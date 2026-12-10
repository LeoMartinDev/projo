import type { LinkedItemInfo } from '../../src/core/metadata/linking.ts'
import type { ReviewCandidate, ReviewQueue } from '../../src/core/source/review-groups.ts'
import { awaitsReview } from '../../src/core/source/review-groups.ts'
import type { IdentifiedEpisodes } from '../../src/core/source/series-suggestion.ts'
import type { Source } from '../../src/core/source/source.ts'

type ReviewSource = Pick<
  Source,
  'id' | 'libraryId' | 'rootId' | 'relativePath' | 'state' | 'matchState' | 'reviewReason'
>

type Item = LinkedItemInfo & { title?: string; year?: number }

// SQLite ascending order: an absent number first
const ascending = (a: number | undefined, b: number | undefined): number =>
  a === b ? 0 : a === undefined ? -1 : b === undefined ? 1 : a - b

/**
 * In-memory `ReviewQueue` over sources, items and their links, like the SQLite adapter: the files
 * to review newest id first, each with its lowest linked episode under a show.
 */
export const inMemoryReviewQueue = ({
  sources,
  item,
  linksOf,
}: {
  sources: () => Iterable<ReviewSource>
  item: (id: string) => Item | undefined
  linksOf: (sourceId: string) => readonly string[]
}): ReviewQueue => {
  const episodeOf = (sourceId: string): ReviewCandidate['episode'] => {
    const [first] = linksOf(sourceId)
      .flatMap((id) => {
        const episode = item(id)
        if (episode?.kind !== 'episode' || episode.parentId === undefined) return []
        const show = item(episode.parentId)?.parentId
        return show === undefined ? [] : [{ episode, show: item(show) }]
      })
      .sort(
        (a, b) =>
          ascending(a.episode.seasonNumber, b.episode.seasonNumber) ||
          ascending(a.episode.episodeNumber, b.episode.episodeNumber),
      )
    if (first?.show === undefined) return undefined
    const { episode, show } = first
    return {
      showId: show.id,
      ...(show.title === undefined ? {} : { showTitle: show.title }),
      ...(episode.seasonNumber === undefined ? {} : { seasonNumber: episode.seasonNumber }),
      ...(episode.episodeNumber === undefined ? {} : { episodeNumber: episode.episodeNumber }),
    }
  }
  return {
    candidates: ({ libraryId }) =>
      [...sources()]
        .filter(
          (source) =>
            awaitsReview(source) && (libraryId === undefined || source.libraryId === libraryId),
        )
        .sort((a, b) => (a.id < b.id ? 1 : a.id > b.id ? -1 : 0))
        .map((source) => {
          const episode = episodeOf(source.id)
          return {
            id: source.id,
            rootId: source.rootId,
            relativePath: source.relativePath,
            ...(source.reviewReason === undefined ? {} : { reviewReason: source.reviewReason }),
            ...(episode === undefined ? {} : { episode }),
          }
        }),
  }
}

/**
 * In-memory `IdentifiedEpisodes` over the same sources, items and links, like the SQLite adapter:
 * the `matched` and `manual` files of a root under a folder, one row per episode of a TMDB show.
 */
export const inMemoryIdentifiedEpisodes = ({
  sources,
  item,
  linksOf,
}: {
  sources: () => Iterable<ReviewSource>
  item: (id: string) => Item | undefined
  linksOf: (sourceId: string) => readonly string[]
}): IdentifiedEpisodes => ({
  under: ({ rootId, folder }) =>
    [...sources()]
      .filter(
        (source) =>
          source.rootId === rootId &&
          (folder === '' || source.relativePath.startsWith(`${folder}/`)) &&
          (source.matchState === 'matched' || source.matchState === 'manual'),
      )
      .flatMap((source) =>
        linksOf(source.id).flatMap((id) => {
          const episode = item(id)
          if (episode?.kind !== 'episode' || episode.parentId === undefined) return []
          const showId = item(episode.parentId)?.parentId
          const show = showId === undefined ? undefined : item(showId)
          if (show?.kind !== 'series' || show.tmdbId === undefined) return []
          return [
            {
              relativePath: source.relativePath,
              series: {
                tmdbId: show.tmdbId,
                title: show.title ?? '',
                ...(show.year === undefined ? {} : { year: show.year }),
              },
            },
          ]
        }),
      ),
})
