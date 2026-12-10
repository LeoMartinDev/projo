import { afterEach, describe, expect, test } from 'bun:test'
import { chmodSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'

import { createTempDir } from '../../../test/support/database.ts'
import { generateVideo, hasFfmpeg } from '../../../test/support/media.ts'
import { createFfprobe, parseKeyframePackets } from './ffprobe.ts'

let temp: ReturnType<typeof createTempDir> | undefined
afterEach(() => temp?.cleanup())

const ffprobeLines = (args: string[]): string[] =>
  Bun.spawnSync(['ffprobe', '-v', 'error', ...args])
    .stdout.toString()
    .split('\n')
    .filter((line) => line !== '')

describe('playback ffprobe', () => {
  test('a live probe that hangs is killed at its timeout, like the scanner one', async () => {
    temp = createTempDir()
    const binary = join(temp.path, 'ffprobe')
    writeFileSync(binary, '#!/bin/sh\nexec sleep 30\n')
    chmodSync(binary, 0o755)
    const started = Date.now()
    const result = await createFfprobe({ binary, probeTimeoutMs: 200 }).probe('/media/film.mkv')
    expect(result).toMatchObject({ ok: false, error: { code: 'media/ffprobe_failed' } })
    expect(Date.now() - started).toBeLessThan(5_000)
  })

  test('keyframe times from the packet listing, relative to the container start', () => {
    const packets = [
      'pts_time=1.500000|dts_time=1.458333|flags=K__',
      'pts_time=2.000000|dts_time=1.500000|flags=___',
      'pts_time=3.500000|dts_time=3.458333|flags=K_D',
      '',
    ].join('\n')
    expect(parseKeyframePackets(packets, 1.5)).toEqual([0, 2])
  })

  test('a keyframe without a pts (an AVI with B-frames) is placed at its dts', () => {
    const packets = [
      'pts_time=N/A|dts_time=0.000000|flags=K__',
      'pts_time=N/A|dts_time=0.040000|flags=___',
      'pts_time=0.080000|dts_time=0.080000|flags=___',
      'pts_time=N/A|dts_time=1.960000|flags=K__',
      'pts_time=N/A|dts_time=N/A|flags=K__',
    ].join('\n')
    expect(parseKeyframePackets(packets, 0)).toEqual([0, 1.96])
  })

  test('fields are read by name, in whatever order ffprobe prints them', () => {
    expect(parseKeyframePackets('flags=K__|dts_time=4.000000|pts_time=N/A\n', 0)).toEqual([4])
  })

  test.skipIf(!hasFfmpeg())(
    'an Xvid AVI with B-frames, whose keyframe packets have no pts, is indexed',
    async () => {
      temp = createTempDir()
      const path = await generateVideo(temp.path, {
        container: 'avi',
        video: 'mpeg4',
        audio: 'ac3',
        durationS: 6,
      })
      const keyPackets = ffprobeLines([
        '-select_streams',
        'v:0',
        '-show_entries',
        'packet=pts_time,flags',
        '-of',
        'compact=p=0',
        path,
      ]).filter((line) => line.includes('flags=K'))
      expect(keyPackets.length).toBeGreaterThanOrEqual(3)
      expect(keyPackets.every((line) => line.includes('pts_time=N/A'))).toBe(true)

      const index = await createFfprobe().extract({ path, videoStreamIndex: 0 })
      expect(index.ok).toBe(true)
      if (!index.ok) return
      expect(index.value.durationS).toBeCloseTo(6, 0)
      const { keyframes } = index.value
      expect(keyframes).toHaveLength(keyPackets.length)
      expect(keyframes.slice(0, 3).map((time) => Math.round(time))).toEqual([0, 2, 4])

      // The decoded key frames (in display order) come a few frames after their packet's dts:
      // a keyframe's dts never lies after its picture, so a seek to it never skips the picture.
      const decoded = ffprobeLines([
        '-select_streams',
        'v:0',
        '-show_entries',
        'frame=key_frame,best_effort_timestamp_time',
        '-of',
        'compact=p=0',
        path,
      ])
        .filter((line) => line.includes('key_frame=1'))
        .map((line) => Number(/best_effort_timestamp_time=([\d.]+)/.exec(line)?.[1]))
      expect(decoded).toHaveLength(keyframes.length)
      const pairs = keyframes.flatMap((time, i) => {
        const picture = decoded[i] ?? Number.NaN
        return Number.isFinite(picture) ? [{ time, picture }] : []
      })
      expect(pairs.length).toBeGreaterThanOrEqual(3)
      for (const { time, picture } of pairs) {
        expect(picture).toBeGreaterThanOrEqual(time)
        expect(picture - time).toBeLessThan(0.25)
      }
    },
  )
})
