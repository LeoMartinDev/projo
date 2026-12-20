import { type KeyboardEvent, useEffect, useId, useRef, useState, useSyncExternalStore } from 'react'
import { useTranslation } from 'react-i18next'

import { versionLabels } from '@projo/i18n/versions'
import type {
  AudioTrackDto,
  ChapterDto,
  PlaybackQuality,
  PlaybackSessionDto,
  SubtitleTrackDto,
} from '@projo/shared/api/playback'
import { canChoose, type SubtitleChoice } from '@projo/player/core/subtitles'

import { formatClock } from '../../../shared/format/format.ts'
import { media } from '@projo/design/media'
import { focusMenu, tabStops } from './menu-focus.ts'
import {
  channelLayout,
  delayDescription,
  delayValue,
  qualityDetail,
  qualityLabel,
  qualityValue,
  speedLabel,
  trackName,
} from './menu-labels.ts'
import {
  DelayStepper,
  MenuAction,
  MenuHeader,
  MenuLink,
  MenuOption,
  MenuSection,
  MenuSeparator,
  MenuSwitch,
  shiftedDelay,
  TextSizeControl,
} from './menu-parts.tsx'
import { CheckIcon, CloseIcon, PictureInPictureIcon } from './player-icons.tsx'
import { playbackRates, type SubtitleSettings } from './player-settings.ts'

export type PlayerMenu = 'languages' | 'settings' | 'chapters'

export type LanguagesTab = 'audio' | 'subtitles'

export const hasQualityChoice = (session: PlaybackSessionDto) =>
  session.availableQualities.length > 1 || session.versions.length > 1

const wideQuery = `(not ${media.compact}) and (not ${media.short})`
const subscribeWide = (notify: () => void) => {
  const query = window.matchMedia(wideQuery)
  query.addEventListener('change', notify)
  return () => query.removeEventListener('change', notify)
}
const useWideMenu = () =>
  useSyncExternalStore(
    subscribeWide,
    () => window.matchMedia(wideQuery).matches,
    () => true,
  )

/* ── subtitles and audio ─────────────────────────────────────────────────── */

export const LanguagesMenu = ({
  session,
  audioIndex,
  subtitleId,
  tab,
  onTab,
  onClose,
  onAudio,
  onSubtitle,
  subtitleSettings,
  onSubtitleSettings,
  sizeAdjustable,
}: {
  session: PlaybackSessionDto
  audioIndex: number | undefined
  subtitleId: string | undefined
  tab: LanguagesTab
  onTab: (tab: LanguagesTab) => void
  onClose: () => void
  onAudio: (track: AudioTrackDto) => void
  onSubtitle: (choice: SubtitleChoice) => void
  subtitleSettings: SubtitleSettings
  onSubtitleSettings: (update: (settings: SubtitleSettings) => SubtitleSettings) => void
  sizeAdjustable: boolean
}) => {
  const { t } = useTranslation()
  const wide = useWideMenu()
  const baseId = useId()
  const tabs: LanguagesTab[] = ['audio', 'subtitles']

  // Audio: the language in words, its layout below; two tracks of one language
  // are told apart by their own title.
  const audioLabels = session.audioTracks.map((track, position) => trackName(t, track, position))
  const audioDetail = (track: AudioTrackDto, position: number) =>
    [
      audioLabels.filter((label) => label === audioLabels[position]).length > 1
        ? track.title
        : undefined,
      channelLayout(t, track.channels),
    ]
      .filter((part) => part !== undefined && part !== '')
      .join(' · ')

  const subtitleLabels = session.subtitleTracks.map((track, position) =>
    trackName(t, track, position),
  )
  const subtitleFlags = (track: SubtitleTrackDto) =>
    [
      ...(track.forced ? [t('player.menu.forced')] : []),
      ...(track.sdh ? [t('player.menu.sdh')] : []),
    ].join(' · ')
  const subtitleDetail = (track: SubtitleTrackDto, position: number) => {
    if (track.delivery === 'unsupported') return t('player.menu.unsupported')
    // Two tracks alike in every word shown: say where each comes from.
    const twin = session.subtitleTracks.some(
      (other, index) =>
        other.id !== track.id &&
        subtitleLabels[index] === subtitleLabels[position] &&
        subtitleFlags(other) === subtitleFlags(track),
    )
    const parts = [subtitleFlags(track), twin ? t(`player.menu.origin.${track.origin}`) : undefined]
    return parts.filter((part) => part !== undefined && part !== '').join(' · ') || undefined
  }

  const onTabKey = (event: KeyboardEvent<HTMLDivElement>) => {
    const step = event.key === 'ArrowRight' ? 1 : event.key === 'ArrowLeft' ? -1 : 0
    if (step === 0) return
    event.preventDefault()
    const next = tabs[(tabs.indexOf(tab) + step + tabs.length) % tabs.length] ?? tab
    onTab(next)
    event.currentTarget.querySelector<HTMLElement>(`[data-tab="${next}"]`)?.focus()
  }

  const subtitlesOff = subtitleId === undefined
  const shiftDelay = (stepMs: number) =>
    onSubtitleSettings((settings) => ({
      ...settings,
      delayMs: shiftedDelay(settings.delayMs, stepMs),
    }))

  const audioStops = tabStops(session.audioTracks.map((track) => track.index === audioIndex))
  const subtitleStops = tabStops([
    subtitlesOff,
    ...session.subtitleTracks.map((track) => track.id === subtitleId),
  ])
  const audioOptions = session.audioTracks.map((track, position) => (
    <MenuOption
      key={track.index}
      checked={track.index === audioIndex}
      tabStop={audioStops[position]}
      label={audioLabels[position] ?? ''}
      detail={audioDetail(track, position) || undefined}
      onSelect={() => onAudio(track)}
    />
  ))
  const subtitleOptions = (
    <>
      <MenuOption
        checked={subtitlesOff}
        tabStop={subtitleStops[0]}
        label={t('player.menu.off')}
        onSelect={() => onSubtitle({ kind: 'off' })}
      />
      {session.subtitleTracks.map((track, position) => (
        <MenuOption
          key={track.id}
          checked={track.id === subtitleId}
          tabStop={subtitleStops[position + 1]}
          disabled={!canChoose(track)}
          label={subtitleLabels[position] ?? ''}
          detail={subtitleDetail(track, position)}
          onSelect={() => onSubtitle({ kind: 'track', track })}
        />
      ))}
    </>
  )

  // Text size and subtitle timing, under one hairline: two 48px rows, no gap.
  const subtitleControls = (
    <div className="p-menu-controls">
      {sizeAdjustable ? (
        <div className="p-menu-ctl">
          <span className="p-menu-ctl__main">
            <span className="p-menu-ctl__label">{t('player.menu.size')}</span>
            <span className="p-menu-ctl__detail">
              {t(`player.menu.sizes.${subtitleSettings.size}`)}
            </span>
          </span>
          <TextSizeControl
            size={subtitleSettings.size}
            disabled={subtitlesOff}
            onSize={(size) => onSubtitleSettings((settings) => ({ ...settings, size }))}
          />
        </div>
      ) : undefined}
      <div className="p-menu-ctl">
        <span className="p-menu-ctl__main">
          <span className="p-menu-ctl__label">{t('player.menu.delay')}</span>
          <span className="p-menu-ctl__detail">
            {delayDescription(t, subtitleSettings.delayMs)}
          </span>
        </span>
        <DelayStepper
          delayMs={subtitleSettings.delayMs}
          valueText={delayValue(subtitleSettings.delayMs)}
          disabled={subtitlesOff}
          onShift={shiftDelay}
        />
      </div>
    </div>
  )

  // Wide: two columns, whitespace between them and no divider.
  if (wide)
    return (
      <div className="p-menu p-menu--wide">
        <MenuHeader title={t('player.menu.title')} onClose={onClose} />
        <div className="p-menu-cols">
          <div className="p-menu-col">
            <MenuSection title={t('player.menu.audio')} />
            <div
              className="p-menu-list"
              role="radiogroup"
              aria-label={t('player.menu.audio')}
              data-initial-focus={tab === 'audio' ? '' : undefined}
            >
              {audioOptions}
            </div>
          </div>
          <div className="p-menu-col">
            <MenuSection title={t('player.menu.subtitles')} />
            <div
              className="p-menu-list"
              role="radiogroup"
              aria-label={t('player.menu.subtitles')}
              data-initial-focus={tab === 'subtitles' ? '' : undefined}
            >
              {subtitleOptions}
            </div>
          </div>
        </div>
        <MenuSeparator />
        {subtitleControls}
      </div>
    )

  // Narrow: the two columns become tabs, one panel at a time.
  return (
    <div className="p-menu">
      <header className="p-menu-head p-menu-head--tabs">
        <div
          className="p-menu-tabs"
          role="tablist"
          aria-label={t('player.menu.title')}
          onKeyDown={onTabKey}
        >
          {tabs.map((name) => (
            <button
              key={name}
              type="button"
              role="tab"
              id={`${baseId}-tab-${name}`}
              data-tab={name}
              className="p-menu-tabs__item"
              aria-selected={name === tab}
              aria-controls={`${baseId}-panel-${name}`}
              tabIndex={name === tab ? 0 : -1}
              onClick={() => onTab(name)}
            >
              {t(`player.menu.${name}`)}
            </button>
          ))}
        </div>
        <button
          type="button"
          className="p-menu-head__close"
          aria-label={t('common.close')}
          onClick={onClose}
        >
          <CloseIcon size={16} />
        </button>
      </header>

      <div className="p-menu-panels">
        {tabs.map((name) => (
          <div
            key={name}
            id={`${baseId}-panel-${name}`}
            className="p-menu-panel"
            role="tabpanel"
            aria-labelledby={`${baseId}-tab-${name}`}
            data-active={name === tab ? '' : undefined}
            inert={name !== tab}
          >
            <div className="p-menu-list" role="radiogroup" aria-label={t(`player.menu.${name}`)}>
              {name === 'audio' ? audioOptions : subtitleOptions}
            </div>
            {name === 'subtitles' ? (
              <>
                <MenuSeparator />
                {subtitleControls}
              </>
            ) : undefined}
          </div>
        ))}
      </div>
    </div>
  )
}

/* ── settings, and its sub-menus ─────────────────────────────────────────── */

type SettingsPage = 'root' | 'quality' | 'speed' | 'version'

export const SettingsMenu = ({
  session,
  rate,
  onRate,
  onQuality,
  onVersion,
  pipAvailable,
  onPip,
  infoShown,
  onInfoShown,
  onClose,
}: {
  session: PlaybackSessionDto
  rate: number
  onRate: (rate: number) => void
  onQuality: (quality: PlaybackQuality) => void
  onVersion: (sourceId: string) => void
  pipAvailable: boolean
  onPip: () => void
  infoShown: boolean
  onInfoShown: (shown: boolean) => void
  onClose: () => void
}) => {
  const { t } = useTranslation()
  const [page, setPage] = useState<SettingsPage>('root')
  // The sub-menu the settings came back from: its row takes focus again.
  const [opened, setOpened] = useState<SettingsPage>('root')
  const rootRef = useRef<HTMLDivElement | undefined>(undefined)
  const listRef = useRef<HTMLDivElement | undefined>(undefined)

  const open = (next: SettingsPage) => {
    setOpened(next)
    setPage(next)
  }
  const back = () => setPage('root')

  // A sub-menu takes focus when it opens (its checked option, else its first
  // control); going back hands focus to the row that opened it.
  useEffect(() => {
    if (page === 'root') {
      rootRef.current?.querySelector<HTMLElement>(`[data-opens="${opened}"]`)?.focus()
      return
    }
    focusMenu(listRef.current?.closest<HTMLElement>('[data-player-overlay]') ?? undefined)
  }, [page, opened])

  const qualities =
    session.availableQualities.length > 0 ? session.availableQualities : (['original'] as const)
  const qualityStops = tabStops(qualities.map((quality) => quality === session.quality))
  const versionNames = versionLabels(
    t,
    session.versions.map((version) => version.version),
  )
  const versionStops = tabStops(session.versions.map((version) => version.selected))

  if (page === 'quality')
    return (
      <div className="p-menu">
        <MenuHeader title={t('player.menu.quality')} onBack={back} onClose={onClose} />
        <div
          ref={(node) => {
            listRef.current = node ?? undefined
          }}
          className="p-menu-list"
          role="radiogroup"
          aria-label={t('player.menu.quality')}
          data-initial-focus
        >
          {qualities.map((quality, position) => (
            <MenuOption
              key={quality}
              checked={quality === session.quality}
              tabStop={qualityStops[position]}
              label={qualityLabel(t, quality)}
              detail={qualityDetail(t, quality, session.media)}
              onSelect={() => onQuality(quality)}
            />
          ))}
        </div>
      </div>
    )

  if (page === 'speed')
    return (
      <div className="p-menu">
        <MenuHeader title={t('player.menu.speed')} onBack={back} onClose={onClose} />
        <div
          ref={(node) => {
            listRef.current = node ?? undefined
          }}
          className="p-menu-list"
          role="radiogroup"
          aria-label={t('player.menu.speed')}
          data-initial-focus
        >
          {playbackRates.map((value) => (
            <MenuOption
              key={value}
              checked={value === rate}
              label={speedLabel(t, value)}
              onSelect={() => onRate(value)}
            />
          ))}
        </div>
      </div>
    )

  if (page === 'version')
    return (
      <div className="p-menu">
        <MenuHeader title={t('player.menu.version')} onBack={back} onClose={onClose} />
        <div
          ref={(node) => {
            listRef.current = node ?? undefined
          }}
          className="p-menu-list"
          role="radiogroup"
          aria-label={t('player.menu.version')}
          data-initial-focus
        >
          {session.versions.map((version, position) => (
            <MenuOption
              key={version.sourceId}
              checked={version.selected}
              tabStop={versionStops[position]}
              label={versionNames[position] ?? ''}
              onSelect={() => onVersion(version.sourceId)}
            />
          ))}
        </div>
      </div>
    )

  return (
    <div className="p-menu">
      <MenuHeader title={t('player.menu.settings')} onClose={onClose} />
      <div
        ref={(node) => {
          rootRef.current = node ?? undefined
        }}
        className="p-menu-list"
        data-initial-focus
      >
        {hasQualityChoice(session) ? (
          <MenuLink
            opens="quality"
            label={t('player.menu.quality')}
            value={qualityValue(t, session.quality, session.media)}
            onOpen={() => open('quality')}
          />
        ) : undefined}
        {session.versions.length > 1 ? (
          <MenuLink
            opens="version"
            label={t('player.menu.version')}
            value={
              versionNames[session.versions.findIndex((version) => version.selected)] ??
              t('player.menu.version')
            }
            onOpen={() => open('version')}
          />
        ) : undefined}
        <MenuLink
          opens="speed"
          label={t('player.menu.speed')}
          value={speedLabel(t, rate)}
          onOpen={() => open('speed')}
        />
        <MenuSeparator />
        {pipAvailable ? (
          <MenuAction
            label={t('player.menu.pip')}
            icon={<PictureInPictureIcon size={20} />}
            onAct={onPip}
          />
        ) : undefined}
        <MenuSwitch label={t('player.info.title')} checked={infoShown} onChange={onInfoShown} />
      </div>
    </div>
  )
}

/* ── chapters ────────────────────────────────────────────────────────────── */

export const ChaptersMenu = ({
  chapters,
  chapterIndex,
  onChapter,
  onClose,
}: {
  chapters: readonly ChapterDto[]
  chapterIndex: number
  onChapter: (positionMs: number) => void
  onClose: () => void
}) => {
  const { t } = useTranslation()
  const listRef = useRef<HTMLOListElement | undefined>(undefined)
  useEffect(() => {
    listRef.current?.querySelector('[aria-current="true"]')?.scrollIntoView({ block: 'nearest' })
  }, [])
  return (
    <div className="p-menu">
      <MenuHeader title={t('player.menu.chapters')} onClose={onClose} />
      <ol
        ref={(node) => {
          listRef.current = node ?? undefined
        }}
        className="p-menu-list"
        data-arrow-list
        data-initial-focus
      >
        {chapters.map((chapter, position) => (
          <li key={chapter.startMs}>
            <button
              type="button"
              className="p-menu-row"
              aria-current={position === chapterIndex ? 'true' : undefined}
              onClick={() => onChapter(chapter.startMs)}
            >
              <span className="p-menu-row__main">
                <span className="p-menu-row__label">
                  {chapter.title ?? t('player.menu.chapterNumber', { number: position + 1 })}
                </span>
              </span>
              <span className="p-menu-row__value">{formatClock(chapter.startMs)}</span>
              <span className="p-menu-row__check" aria-hidden="true">
                {position === chapterIndex ? <CheckIcon size={18} /> : undefined}
              </span>
            </button>
          </li>
        ))}
      </ol>
    </div>
  )
}
