import type { TFunction } from 'i18next'

import type { PlaybackQuality, PlaybackSessionDto } from '@projo/shared/api/playback'

import { currentLocale } from '../../../shared/i18n/index.ts'
import { languageName } from '../../item/media-labels.ts'

/**
 * What the player's menus show (§10.7): plain words, never a codec or a raw
 * code. Everything here is a pure rule so it can be tested beside the menus.
 */

const rateText = (rate: number, locale: string) =>
  new Intl.NumberFormat(locale, { maximumFractionDigits: 2 }).format(rate)

/** `Normal` at 1×, `1.5×` otherwise: a speed reads as a word when it is the usual one. */
export const speedLabel = (t: TFunction, rate: number, locale: string = currentLocale()) =>
  rate === 1 ? t('player.menu.speedNormal') : `${rateText(rate, locale)}×`

/** The layout of an audio track: `Stereo`, `5.1`…; nothing when the file does not say. */
export const channelLayout = (t: TFunction, channels: number | undefined) => {
  if (channels === undefined) return undefined
  if (channels === 1) return t('player.menu.mono')
  if (channels === 2) return t('player.menu.stereo')
  if (channels === 6) return '5.1'
  if (channels === 8) return '7.1'
  return t('player.menu.channels', { count: channels })
}

const qualityHeights: Record<Exclude<PlaybackQuality, 'original'>, number> = {
  '1080p': 1080,
  '720p': 720,
  '480p': 480,
}

/**
 * The resolution a quality plays at: the source's own height for `Original`
 * (`720p` for a 720p file), the requested one below. The height is the one the
 * server counts the file at (§10.2: a scope film 1920×800 is 1080p).
 */
export const qualityHeight = (
  quality: PlaybackQuality,
  media: PlaybackSessionDto['media'] | undefined,
): number | undefined => {
  if (quality !== 'original') return qualityHeights[quality]
  const video = media?.video
  if (video === undefined) return undefined
  if (video.height === undefined && video.width === undefined) return undefined
  return Math.max(video.height ?? 0, Math.round(((video.width ?? 0) * 9) / 16))
}

/** `Original` or the resolution itself, as the first line of a quality row. */
export const qualityLabel = (t: TFunction, quality: PlaybackQuality) =>
  quality === 'original' ? t('player.menu.original') : quality

/** `720p · plays the file as is`, `480p · uses less data`: what a quality does. */
export const qualityDetail = (
  t: TFunction,
  quality: PlaybackQuality,
  media: PlaybackSessionDto['media'] | undefined,
) => {
  const height = qualityHeight(quality, media)
  const resolution = height === undefined ? undefined : `${height}p`
  const effect =
    quality === 'original' ? t('player.menu.qualityOriginal') : t('player.menu.qualityLower')
  return [resolution, effect].filter((part) => part !== undefined).join(' · ')
}

/** `Original · 720p`: the current quality, as the settings row shows it. */
export const qualityValue = (
  t: TFunction,
  quality: PlaybackQuality,
  media: PlaybackSessionDto['media'] | undefined,
) => {
  const label = qualityLabel(t, quality)
  const height = quality === 'original' ? qualityHeight(quality, media) : undefined
  return height === undefined ? label : `${label} · ${height}p`
}

/** `English`, else the track's own title, else `Track 2`: a name, never a code. */
export const trackName = (
  t: TFunction,
  track: { language?: string | undefined; title?: string | undefined },
  position: number,
  locale: string = currentLocale(),
) =>
  languageName(track.language, locale) ??
  track.title ??
  t('player.menu.track', { number: position + 1 })

/**
 * What the subtitle timing does, in plain words: `Subtitles appear 0.3 s later`,
 * `earlier`, or `In sync`.
 */
export const delayDescription = (
  t: TFunction,
  delayMs: number,
  locale: string = currentLocale(),
) => {
  if (delayMs === 0) return t('player.menu.delayInSync')
  const seconds = new Intl.NumberFormat(locale, { maximumFractionDigits: 2 }).format(
    Math.abs(delayMs) / 1000,
  )
  return t(delayMs > 0 ? 'player.menu.delayLater' : 'player.menu.delayEarlier', { seconds })
}

/** `+0.3 s`, `−0.3 s`, `0 s`: the value of the timing stepper. */
export const delayValue = (delayMs: number, locale: string = currentLocale()) => {
  const seconds = new Intl.NumberFormat(locale, { maximumFractionDigits: 2 }).format(
    Math.abs(delayMs) / 1000,
  )
  return `${delayMs > 0 ? '+' : delayMs < 0 ? '−' : ''}${seconds} s`
}
