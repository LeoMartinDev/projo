import { z } from 'zod'

import { appError, type AppError, err, ok, type Result } from '@projo/shared'

import type { MediaInfo, MediaProber } from '../../core/playback/media-info.ts'
import type { KeyframeExtractor } from '../../core/playback/ports.ts'
import type { KeyframeIndex } from '../../core/playback/hls-playlist.ts'
import { toHostPath } from '../fs/host-paths.ts'
import { createFfprobeProber } from '../media/ffprobe.ts'
import { type ProcessPriority, runProcess, stderrTail } from '../media/process.ts'
import { matroskaKeyframesOf } from './matroska-cues.ts'
import { readMediaInfo } from './probe-reader.ts'

type ProbeError = AppError<'media/ffprobe_failed'>

const failure = (message: string, context: Record<string, unknown>, cause?: unknown): ProbeError =>
  appError('media/ffprobe_failed', message, {
    context,
    ...(cause === undefined ? {} : { cause }),
  })

const KEYFRAME_SCAN_TIMEOUT_MS = 30 * 60_000

const run = async (
  binary: string,
  priority: ProcessPriority,
  args: string[],
  signal?: AbortSignal,
): Promise<Result<string, ProbeError>> => {
  const output = await runProcess({
    command: binary,
    args,
    timeoutMs: KEYFRAME_SCAN_TIMEOUT_MS,
    priority,
    ...(signal === undefined ? {} : { signal }),
  })
  if (!output.ok) return err(failure('cannot run ffprobe', { binary }, output.error))
  if (output.value.exitCode !== 0) {
    return err(
      failure('ffprobe failed', {
        code: output.value.exitCode,
        stderr: stderrTail(output.value.stderr, 2000),
      }),
    )
  }
  return ok(output.value.stdout)
}

const parseJson = (text: string): unknown => {
  try {
    return JSON.parse(text) as unknown
  } catch {
    return undefined
  }
}

const relativeKeyframes = (times: readonly number[], startS: number): number[] =>
  [...new Set(times.map((time) => Math.max(0, Math.round((time - startS) * 1e6) / 1e6)))].sort(
    (a, b) => a - b,
  )

const packetTime = (value: string | undefined): number | undefined => {
  if (value === undefined || value === '' || value === 'N/A') return undefined
  const time = Number(value)
  return Number.isFinite(time) ? time : undefined
}

const packetFields = (line: string): Map<string, string> =>
  new Map(
    line
      .trim()
      .split('|')
      .map((field): [string, string] => {
        const at = field.indexOf('=')
        return at < 0 ? [field, ''] : [field.slice(0, at), field.slice(at + 1)]
      }),
  )

/**
 * Keyframe times from `ffprobe -show_entries packet=pts_time,dts_time,flags -of compact=p=0`
 * (`pts_time=…|dts_time=…|flags=K__` per packet, fields read by name). A keyframe without a
 * presentation time (an AVI with B-frames gives none to its I and P frames) is placed at its
 * decoding time, the time ffmpeg's `-ss` seeks an AVI by (its index is in decoding order).
 */
export const parseKeyframePackets = (text: string, startS: number): number[] => {
  const times: number[] = []
  for (const line of text.split('\n')) {
    const fields = packetFields(line)
    if (!(fields.get('flags') ?? '').startsWith('K')) continue
    const time = packetTime(fields.get('pts_time')) ?? packetTime(fields.get('dts_time'))
    if (time !== undefined) times.push(time)
  }
  return relativeKeyframes(times, startS)
}

const formatSchema = z.object({
  format: z
    .looseObject({
      start_time: z.coerce.number().optional().catch(undefined),
      duration: z.coerce.number().optional().catch(undefined),
    })
    .optional()
    .catch(undefined),
})

const readFormat = (value: unknown): { startS: number; durationS?: number } => {
  const parsed = formatSchema.safeParse(value)
  const format = parsed.success ? parsed.data.format : undefined
  const start = format?.start_time
  const duration = format?.duration
  return {
    startS: start !== undefined && Number.isFinite(start) ? start : 0,
    ...(duration !== undefined && Number.isFinite(duration) && duration > 0
      ? { durationS: duration }
      : {}),
  }
}

export const fileInput = (path: string): string => `file:${toHostPath(path)}`

export const createFfprobe = ({
  binary = 'ffprobe',
  processPriority = 'normal',
  probeTimeoutMs,
}: {
  binary?: string
  processPriority?: ProcessPriority
  probeTimeoutMs?: number
} = {}): MediaProber & KeyframeExtractor => {
  const prober = createFfprobeProber({
    binary,
    processPriority,
    ...(probeTimeoutMs === undefined ? {} : { timeoutMs: probeTimeoutMs }),
  })
  return {
    probe: async (path): Promise<Result<MediaInfo, ProbeError>> => {
      const probed = await prober.probe({ path })
      if (!probed.ok) {
        const { error } = probed
        return err(
          error.code === 'media/ffprobe_failed'
            ? { ...error, code: error.code }
            : failure(error.message, { path, ...error.context }, error),
        )
      }
      const media = readMediaInfo(probed.value)
      return media === undefined ? err(failure('ffprobe returned no stream', { path })) : ok(media)
    },

    extract: async ({
      path,
      videoStreamIndex,
      signal,
    }): Promise<Result<KeyframeIndex, ProbeError>> => {
      const format = await run(
        binary,
        processPriority,
        [
          '-v',
          'error',
          '-show_entries',
          'format=start_time,duration',
          '-of',
          'json',
          fileInput(path),
        ],
        signal,
      )
      if (!format.ok) return format
      const { startS, durationS } = readFormat(parseJson(format.value))
      const fromCues = await matroskaKeyframesOf(path)
      if (fromCues !== undefined) {
        const keyframes = relativeKeyframes(fromCues, startS)
        return ok({ keyframes, durationS: durationS ?? keyframes[keyframes.length - 1] ?? 0 })
      }
      const packets = await run(
        binary,
        processPriority,
        [
          '-v',
          'error',
          '-select_streams',
          String(videoStreamIndex),
          '-show_entries',
          'packet=pts_time,dts_time,flags',
          '-of',
          'compact=p=0',
          fileInput(path),
        ],
        signal,
      )
      if (!packets.ok) return packets
      const keyframes = parseKeyframePackets(packets.value, startS)
      if (keyframes.length === 0)
        return err(failure('no keyframe found', { path, videoStreamIndex }))
      const last = keyframes[keyframes.length - 1] ?? 0
      return ok({ keyframes, durationS: durationS ?? last })
    },
  }
}
