import { and, desc, eq, sql } from 'drizzle-orm'
import { alias } from 'drizzle-orm/sqlite-core'

import type { ReviewCandidate, ReviewQueue } from '../../core/source/review-groups.ts'
import type { IdentifiedEpisodes } from '../../core/source/series-suggestion.ts'
import type { Db } from './database.ts'
import { stripNulls } from './rows.ts'
import { items } from './schema/items.ts'
import { sourceItems, sources } from './schema/libraries.ts'

const episodes = alias(items, 'episode')
const seasons = alias(items, 'season')
const shows = alias(items, 'show')

type Episode = NonNullable<ReviewCandidate['episode']>

// SQLite ascending order: an absent number first
const before = (a: Episode, b: Episode): boolean => {
  const order = (x: number | undefined, y: number | undefined) =>
    x === y ? 0 : x === undefined ? -1 : y === undefined ? 1 : x - y
  return (order(a.seasonNumber, b.seasonNumber) || order(a.episodeNumber, b.episodeNumber)) < 0
}

/**
 * The files of "To review" (§7.8) in one query: each source with the episodes it is linked to
 * under a show (one row per link, none for a movie or an unlinked file), in `page`'s order.
 */
export const createSqliteReviewQueue = ({ db }: { db: Db }): ReviewQueue => ({
  candidates: ({ libraryId }) => {
    const rows = db
      .select({
        id: sources.id,
        rootId: sources.rootId,
        relativePath: sources.relativePath,
        reviewReason: sources.reviewReason,
        showId: shows.id,
        showTitle: shows.title,
        seasonNumber: episodes.seasonNumber,
        episodeNumber: episodes.episodeNumber,
      })
      .from(sources)
      .leftJoin(sourceItems, eq(sourceItems.sourceId, sources.id))
      .leftJoin(episodes, and(eq(episodes.id, sourceItems.itemId), eq(episodes.kind, 'episode')))
      .leftJoin(seasons, eq(seasons.id, episodes.parentId))
      .leftJoin(shows, eq(shows.id, seasons.parentId))
      .where(
        and(
          eq(sources.state, 'ready'),
          eq(sources.matchState, 'needs_review'),
          libraryId === undefined ? undefined : eq(sources.libraryId, libraryId),
        ),
      )
      .orderBy(desc(sources.id))
      .all()
    const byId = new Map<string, ReviewCandidate>()
    for (const row of rows) {
      const { id, rootId, relativePath, reviewReason, showId, showTitle, ...numbers } =
        stripNulls(row)
      const episode: Episode | undefined =
        showId === undefined
          ? undefined
          : { showId, ...(showTitle === undefined ? {} : { showTitle }), ...numbers }
      const known = byId.get(id)
      if (known === undefined) {
        byId.set(id, {
          id,
          rootId,
          relativePath,
          ...(reviewReason === undefined ? {} : { reviewReason }),
          ...(episode === undefined ? {} : { episode }),
        })
      } else if (
        episode !== undefined &&
        (known.episode === undefined || before(episode, known.episode))
      ) {
        byId.set(id, { ...known, episode })
      }
    }
    return [...byId.values()]
  },
})

/**
 * The identified episode files of a folder (§7.8, the show suggested to "To review"): on the
 * `(root_id, relative_path)` index, `folder/` up to `folder0` (`0` follows `/`).
 */
export const createSqliteIdentifiedEpisodes = ({ db }: { db: Db }): IdentifiedEpisodes => ({
  under: ({ rootId, folder }) =>
    db
      .all<{ relativePath: string; tmdbId: number; title: string; year: number | null }>(
        sql`SELECT s.relative_path AS relativePath, sh.tmdb_id AS tmdbId, sh.title AS title,
            sh.year AS year
          FROM sources s CROSS JOIN source_items si ON si.source_id = s.id
            CROSS JOIN items e ON e.id = si.item_id
            CROSS JOIN items se ON se.id = e.parent_id
            CROSS JOIN items sh ON sh.id = se.parent_id
          WHERE s.root_id = ${rootId}${
            folder === ''
              ? sql``
              : sql` AND s.relative_path >= ${`${folder}/`} AND s.relative_path < ${`${folder}0`}`
          }
            AND +s.match_state IN ('matched', 'manual') AND +e.kind = 'episode'
            AND +sh.kind = 'series' AND sh.tmdb_id IS NOT NULL`,
      )
      .map(({ relativePath, tmdbId, title, year }) => ({
        relativePath,
        series: { tmdbId, title, ...(year === null ? {} : { year }) },
      })),
})
