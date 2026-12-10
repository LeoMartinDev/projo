import type { TmdbEpisodeGroup } from './tmdb.ts'

/**
 * Season split differently from TMDB (§8.2, §9.2): a file's season and episode read in one of
 * the show's alternative orderings (TMDB episode groups), then named by TMDB's regular numbering.
 */

/**
 * The orderings that model seasons: 1 original air date, 3 DVD, 4 digital, 6 production, 7 TV.
 * Never 2 absolute (one long list) nor 5 story arc (arcs are not seasons).
 */
const SEASON_ORDERING_TYPES: ReadonlySet<number> = new Set([1, 3, 4, 6, 7])

export const isSeasonOrdering = (type: number): boolean => SEASON_ORDERING_TYPES.has(type)

export type EpisodePosition = { seasonNumber: number; episodeNumber: number }

const byOrder = <T extends { order: number }>(a: T, b: T): number => a.order - b.order

/**
 * The seasons of an ordering: its groups but those made only of specials (every episode in
 * TMDB's season 0), sorted by `order`: the n-th is season n. Inside each, episodes sorted by
 * `order`: the k-th is episode k. Each episode is named by its regular TMDB position.
 */
export const seasonsOfOrdering = (ordering: TmdbEpisodeGroup): EpisodePosition[][] =>
  ordering.groups
    .filter(
      (group) =>
        group.episodes.length === 0 || group.episodes.some((episode) => episode.seasonNumber !== 0),
    )
    .sort(byOrder)
    .map((group) =>
      [...group.episodes]
        .sort(byOrder)
        .map(({ seasonNumber, episodeNumber }) => ({ seasonNumber, episodeNumber })),
    )

/** The regular TMDB episodes an ordering puts at season `seasonNumber`, episodes `episodeNumbers`. */
const positionsIn = (
  ordering: TmdbEpisodeGroup,
  seasonNumber: number,
  episodeNumbers: readonly number[],
): EpisodePosition[] | undefined => {
  const season = seasonsOfOrdering(ordering)[seasonNumber - 1]
  if (season === undefined) return undefined
  const found: EpisodePosition[] = []
  for (const episodeNumber of episodeNumbers) {
    const position = season[episodeNumber - 1]
    if (position === undefined) break
    found.push(position)
  }
  return found.length === 0 ? undefined : found
}

const keyOf = (positions: readonly EpisodePosition[]): string =>
  positions.map((p) => `${p.seasonNumber}x${p.episodeNumber}`).join(',')

/** One TMDB season, consecutive episodes in order: what one file can be linked to. */
const isRun = ([start, ...rest]: readonly EpisodePosition[]): boolean =>
  start !== undefined &&
  rest.every(
    (position, i) =>
      position.seasonNumber === start.seasonNumber &&
      position.episodeNumber === start.episodeNumber + i + 1,
  )

export type EpisodeGroupMapping = { seasonNumber: number; episodeNumbers: number[] }

/**
 * Maps a file's season and episode(s) (a multi-episode span: consecutive numbers) through the
 * show's orderings. Only the orderings that model seasons count, and of those only the ones that
 * have that position; they must all name the same TMDB episodes, which must be one TMDB season's
 * consecutive episodes. Anything else (none has it, a disagreement, a scattered span) maps to
 * nothing. Season 0 (specials) is never mapped.
 */
export const mapThroughEpisodeGroups = (
  orderings: readonly TmdbEpisodeGroup[],
  at: { seasonNumber: number; episodeNumbers: readonly number[] },
): EpisodeGroupMapping | undefined => {
  if (at.seasonNumber < 1 || at.episodeNumbers.length === 0) return undefined
  const answers = orderings
    .filter((ordering) => isSeasonOrdering(ordering.type))
    .flatMap((ordering) => {
      const positions = positionsIn(ordering, at.seasonNumber, at.episodeNumbers)
      return positions === undefined ? [] : [positions]
    })
  const [first] = answers
  const start = first?.[0]
  if (first === undefined || start === undefined) return undefined
  const key = keyOf(first)
  if (answers.some((answer) => keyOf(answer) !== key) || !isRun(first)) return undefined
  return {
    seasonNumber: start.seasonNumber,
    episodeNumbers: first.map((position) => position.episodeNumber),
  }
}
