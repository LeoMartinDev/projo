import { describe, expect, test } from 'bun:test'
import i18next, { type TFunction } from 'i18next'

import { resources } from '@projo/i18n'

import {
  channelLayout,
  delayDescription,
  delayValue,
  qualityDetail,
  qualityHeight,
  qualityLabel,
  qualityValue,
  speedLabel,
  trackName,
} from './menu-labels.ts'

const translator = async (language: 'fr' | 'en'): Promise<TFunction> => {
  const instance = i18next.createInstance()
  await instance.init({ resources, lng: language, interpolation: { escapeValue: false } })
  return instance.t
}

const french = () => translator('fr')
const english = () => translator('en')

const media = (width: number | undefined, height: number | undefined) => ({
  container: 'mkv',
  sizeBytes: 1,
  ...(width === undefined && height === undefined
    ? {}
    : {
        video: {
          codec: 'h264',
          ...(width === undefined ? {} : { width }),
          ...(height === undefined ? {} : { height }),
        },
      }),
})

describe('speed', () => {
  test('the usual speed is a word, the others keep their factor', async () => {
    expect(speedLabel(await french(), 1, 'fr')).toBe('Normale')
    expect(speedLabel(await french(), 1.5, 'fr')).toBe('1,5×')
    expect(speedLabel(await english(), 1, 'en')).toBe('Normal')
    expect(speedLabel(await english(), 0.5, 'en')).toBe('0.5×')
    expect(speedLabel(await english(), 2, 'en')).toBe('2×')
  })
})

describe('audio layout', () => {
  test('the channel layout in words, nothing when unknown', async () => {
    const t = await french()
    expect(channelLayout(t, undefined)).toBeUndefined()
    expect(channelLayout(t, 1)).toBe('Mono')
    expect(channelLayout(t, 2)).toBe('Stéréo')
    expect(channelLayout(t, 6)).toBe('5.1')
    expect(channelLayout(t, 8)).toBe('7.1')
    expect(channelLayout(t, 3)).toBe('3 canaux')
  })
})

describe('quality', () => {
  test('Original keeps the resolution of the file, a lower one is what was asked', () => {
    expect(qualityHeight('original', media(1280, 720))).toBe(720)
    expect(qualityHeight('original', media(1920, 800))).toBe(1080)
    expect(qualityHeight('original', media(3840, 2160))).toBe(2160)
    expect(qualityHeight('original', media(undefined, undefined))).toBeUndefined()
    expect(qualityHeight('original', media(undefined, 720))).toBe(720)
    expect(qualityHeight('original', media(1280, undefined))).toBe(720)
    expect(qualityHeight('480p', media(1920, 1080))).toBe(480)
  })

  test('two lines: what it is, and what it does', async () => {
    const t = await french()
    expect(qualityLabel(t, 'original')).toBe('Original')
    expect(qualityLabel(t, '480p')).toBe('480p')
    expect(qualityDetail(t, 'original', media(1280, 720))).toBe('720p · lit le fichier tel quel')
    expect(qualityDetail(t, 'original', media(undefined, undefined))).toBe(
      'lit le fichier tel quel',
    )
    expect(qualityDetail(t, '480p', media(1920, 1080))).toBe('480p · consomme moins de données')
    expect(qualityDetail(await english(), 'original', media(1280, 720))).toBe(
      '720p · plays the file as is',
    )
    expect(qualityDetail(await english(), '480p', media(1920, 1080))).toBe('480p · uses less data')
  })

  test('the settings row shows the current one', async () => {
    const t = await french()
    expect(qualityValue(t, 'original', media(1280, 720))).toBe('Original · 720p')
    expect(qualityValue(t, 'original', media(undefined, undefined))).toBe('Original')
    expect(qualityValue(t, '480p', media(1920, 1080))).toBe('480p')
  })
})

describe('track names', () => {
  test('the language in words, else the title, else a number', async () => {
    const t = await french()
    expect(trackName(t, { language: 'eng', title: 'Commentary' }, 0, 'en')).toBe('English')
    expect(trackName(t, { language: 'eng', title: 'Commentary' }, 0, 'fr')).toBe('Anglais')
    expect(trackName(t, { language: 'und', title: 'Director notes' }, 0, 'fr')).toBe(
      'Director notes',
    )
    expect(trackName(t, {}, 1, 'fr')).toBe('Piste 2')
  })
})

describe('subtitle timing', () => {
  test('the effect in plain words', async () => {
    const t = await french()
    const en = await english()
    expect(delayDescription(t, 0, 'fr')).toBe('Les sous-titres sont synchronisés')
    expect(delayDescription(t, 1250, 'fr')).toBe('Les sous-titres apparaissent 1,25 s plus tard')
    expect(delayDescription(en, 0, 'en')).toBe('In sync')
    expect(delayDescription(en, 300, 'en')).toBe('Subtitles appear 0.3 s later')
    expect(delayDescription(en, -300, 'en')).toBe('Subtitles appear 0.3 s earlier')
  })

  test('the value of the stepper', () => {
    expect(delayValue(0, 'en')).toBe('0 s')
    expect(delayValue(300, 'en')).toBe('+0.3 s')
    expect(delayValue(-300, 'en')).toBe('−0.3 s')
    expect(delayValue(1250, 'fr')).toBe('+1,25 s')
  })
})
