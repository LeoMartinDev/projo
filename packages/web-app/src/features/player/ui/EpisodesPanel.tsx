import { useQuery } from '@tanstack/react-query'
import { useState } from 'react'
import { useTranslation } from 'react-i18next'

import { itemTitle, listedNumber } from '@projo/i18n/item-titles'
import type { ItemSummaryDto } from '@projo/shared/api/catalog'

import { formatDuration } from '../../../shared/format/format.ts'
import { currentLocale } from '../../../shared/i18n/index.ts'
import { childrenQuery } from '../../catalog/queries.ts'
import { durationMsOf } from '../../media/media.ts'
import { CheckIcon, CloseIcon } from './player-icons.tsx'
import { episodeCards, episodeNumberLabel, holds, sortedSeasons } from './next-episode.ts'

// The list keeps its height while the season's episodes load (§19): the same
// number of placeholder rows, scrolled inside the menu.
const skeletonRows = [0, 1, 2, 3, 4]

export const EpisodesPanel = ({
  seriesId,
  seasonId,
  currentId,
  onPlay,
  onClose,
}: {
  seriesId: string
  seasonId: string | undefined
  currentId: string
  onPlay: (episode: ItemSummaryDto) => void
  onClose: () => void
}) => {
  const { t } = useTranslation()
  const locale = currentLocale()
  const seasons = useQuery(childrenQuery(seriesId))
  const [chosenSeasonId, setChosenSeasonId] = useState<string>()
  const shownSeasonId = chosenSeasonId ?? seasonId
  const episodes = useQuery({
    ...childrenQuery(shownSeasonId ?? ''),
    enabled: shownSeasonId !== undefined,
  })
  const seasonItems = sortedSeasons(seasons.data?.items ?? [])
  const episodeItems = episodes.data?.items ?? []
  const playing = episodeItems.find((episode) => episode.id === currentId)
  const seasonLabel = (item: ItemSummaryDto) =>
    item.seasonNumber === 0
      ? t('item.specials')
      : item.seasonNumber === undefined
        ? itemTitle(t, item)
        : t('item.season', { number: item.seasonNumber })

  return (
    <div className="p-menu">
      <header className="p-menu-head p-menu-head--tabs">
        {seasonItems.length > 1 ? (
          <div className="p-menu-tabs" role="tablist" aria-label={t('item.seasons')}>
            {seasonItems.map((season) => (
              <button
                key={season.id}
                type="button"
                role="tab"
                className="p-menu-tabs__item"
                aria-selected={season.id === shownSeasonId}
                onClick={() => setChosenSeasonId(season.id)}
              >
                {seasonLabel(season)}
              </button>
            ))}
          </div>
        ) : (
          <h2 className="p-menu-head__title">
            {seasonItems[0] === undefined ? t('item.episodes') : seasonLabel(seasonItems[0])}
          </h2>
        )}
        <button
          type="button"
          className="p-menu-head__close"
          aria-label={t('common.close')}
          onClick={onClose}
        >
          <CloseIcon size={16} />
        </button>
      </header>
      <ol className="p-menu-list" data-arrow-list data-initial-focus>
        {episodes.isPending
          ? skeletonRows.map((row) => (
              <li key={row} className="p-menu-row p-menu-row--skeleton" aria-hidden="true">
                <span className="skeleton p-menu-row__line" />
                <span className="skeleton p-menu-row__line p-menu-row__line--short" />
              </li>
            ))
          : episodeCards(episodeItems).map((episode) => {
              const durationMs = durationMsOf(episode)
              const current = playing !== undefined && holds(episode, playing)
              const number = listedNumber(episode, episodeNumberLabel(episode))
              return (
                <li key={episode.id}>
                  <button
                    type="button"
                    className="p-menu-row"
                    aria-current={current ? 'true' : undefined}
                    onClick={() => (current ? onClose() : onPlay(episode))}
                  >
                    <span className="p-menu-row__main">
                      <span className="p-menu-row__label">
                        {number === undefined ? '' : `${number} · `}
                        {itemTitle(t, episode)}
                      </span>
                    </span>
                    {durationMs === undefined ? undefined : (
                      <span className="p-menu-row__value">
                        {formatDuration(durationMs, locale)}
                      </span>
                    )}
                    <span className="p-menu-row__check" aria-hidden="true">
                      {current ? <CheckIcon size={18} /> : undefined}
                    </span>
                  </button>
                </li>
              )
            })}
      </ol>
      {!episodes.isPending && episodeItems.length === 0 ? (
        <p className="p-menu-empty">{t('item.noEpisodes')}</p>
      ) : undefined}
    </div>
  )
}
