import { describe, expect, test } from 'bun:test'

import { isSeasonOrdering, mapThroughEpisodeGroups, seasonsOfOrdering } from './episode-groups.ts'
import type { TmdbEpisodeGroup } from './tmdb.ts'

/** Episodes of TMDB's regular season `season`, from `from` to `to`, in that order. */
const run = (season: number, from: number, to: number) =>
  Array.from({ length: to - from + 1 }, (_, i) => ({
    seasonNumber: season,
    episodeNumber: from + i,
    order: i,
  }))

const ordering = (
  type: number,
  groups: TmdbEpisodeGroup['groups'],
  id = `group-${type}`,
): TmdbEpisodeGroup => ({ id, type, groups })

/** Black Lagoon: one regular season of 24, split in two "barrages" of 12, specials apart. */
const dvd = ordering(3, [
  { order: 2, episodes: run(1, 13, 24) },
  { order: 0, episodes: run(0, 1, 5) },
  { order: 1, episodes: run(1, 1, 12) },
])
const production = ordering(6, [
  { order: 1, episodes: run(1, 1, 12) },
  { order: 2, episodes: run(1, 13, 24) },
])

describe('orderings that model seasons', () => {
  test('original air date, DVD, digital, production and TV; never absolute nor story arc', () => {
    expect([1, 2, 3, 4, 5, 6, 7].filter(isSeasonOrdering)).toEqual([1, 3, 4, 6, 7])
  })

  test('groups sorted by order, specials-only groups dropped, episodes sorted by order', () => {
    const shuffled = ordering(3, [
      { order: 1, episodes: [{ seasonNumber: 1, episodeNumber: 2, order: 1 }, ...run(1, 1, 1)] },
      { order: 0, episodes: [{ seasonNumber: 0, episodeNumber: 1, order: 0 }] },
    ])
    expect(seasonsOfOrdering(shuffled)).toEqual([
      [
        { seasonNumber: 1, episodeNumber: 1 },
        { seasonNumber: 1, episodeNumber: 2 },
      ],
    ])
  })

  test('a group mixing specials and regular episodes is a season', () => {
    const mixed = ordering(3, [
      { order: 1, episodes: [...run(1, 1, 2), { seasonNumber: 0, episodeNumber: 1, order: 2 }] },
    ])
    expect(seasonsOfOrdering(mixed)[0]).toHaveLength(3)
  })
})

describe('mapping a file through the episode groups (§9.2)', () => {
  test('season 2 episode 1 of the split is TMDB S01E13', () => {
    expect(
      mapThroughEpisodeGroups([dvd, production], { seasonNumber: 2, episodeNumbers: [1] }),
    ).toEqual({ seasonNumber: 1, episodeNumbers: [13] })
  })

  test('a multi-episode span maps each of its episodes', () => {
    expect(mapThroughEpisodeGroups([dvd], { seasonNumber: 2, episodeNumbers: [3, 4] })).toEqual({
      seasonNumber: 1,
      episodeNumbers: [15, 16],
    })
  })

  test('a span running past the end of the season keeps the episodes it has', () => {
    expect(mapThroughEpisodeGroups([dvd], { seasonNumber: 2, episodeNumbers: [12, 13] })).toEqual({
      seasonNumber: 1,
      episodeNumbers: [24],
    })
  })

  test('orderings that do not have the position are left out', () => {
    const shorter = ordering(4, [{ order: 1, episodes: run(1, 1, 12) }])
    expect(
      mapThroughEpisodeGroups([shorter, dvd], { seasonNumber: 2, episodeNumbers: [1] }),
    ).toEqual({ seasonNumber: 1, episodeNumbers: [13] })
  })

  test('two orderings disagreeing: nothing', () => {
    const swapped = ordering(6, [
      { order: 1, episodes: run(1, 1, 12) },
      { order: 2, episodes: [...run(1, 13, 22), ...run(1, 24, 24), ...run(1, 23, 23)] },
    ])
    expect(
      mapThroughEpisodeGroups([dvd, swapped], { seasonNumber: 2, episodeNumbers: [11] }),
    ).toBeUndefined()
    expect(
      mapThroughEpisodeGroups([dvd, swapped], { seasonNumber: 2, episodeNumbers: [1] }),
    ).toEqual({ seasonNumber: 1, episodeNumbers: [13] })
  })

  test('a span the orderings cut differently is a disagreement', () => {
    const cut = ordering(4, [
      { order: 1, episodes: run(1, 1, 12) },
      { order: 2, episodes: run(1, 13, 15) },
    ])
    expect(
      mapThroughEpisodeGroups([dvd, cut], { seasonNumber: 2, episodeNumbers: [3, 4] }),
    ).toBeUndefined()
  })

  test('absolute and story-arc orderings are never read', () => {
    const absolute = ordering(2, [{ order: 1, episodes: run(1, 1, 24) }])
    const arcs = ordering(5, [
      { order: 1, episodes: run(1, 1, 6) },
      { order: 2, episodes: run(1, 7, 12) },
    ])
    expect(
      mapThroughEpisodeGroups([absolute, arcs], { seasonNumber: 2, episodeNumbers: [1] }),
    ).toBeUndefined()
    expect(mapThroughEpisodeGroups([arcs, dvd], { seasonNumber: 2, episodeNumbers: [1] })).toEqual({
      seasonNumber: 1,
      episodeNumbers: [13],
    })
  })

  test('a position no ordering has, or season 0: nothing', () => {
    expect(mapThroughEpisodeGroups([dvd], { seasonNumber: 3, episodeNumbers: [1] })).toBeUndefined()
    expect(
      mapThroughEpisodeGroups([dvd], { seasonNumber: 2, episodeNumbers: [13] }),
    ).toBeUndefined()
    expect(mapThroughEpisodeGroups([dvd], { seasonNumber: 0, episodeNumbers: [1] })).toBeUndefined()
    expect(mapThroughEpisodeGroups([], { seasonNumber: 2, episodeNumbers: [1] })).toBeUndefined()
  })

  test('a span landing on scattered TMDB episodes: nothing', () => {
    const scattered = ordering(3, [
      { order: 1, episodes: run(1, 1, 2) },
      { order: 2, episodes: [...run(1, 5, 5), ...run(2, 1, 1)] },
    ])
    expect(
      mapThroughEpisodeGroups([scattered], { seasonNumber: 2, episodeNumbers: [1, 2] }),
    ).toBeUndefined()
    expect(mapThroughEpisodeGroups([scattered], { seasonNumber: 2, episodeNumbers: [2] })).toEqual({
      seasonNumber: 2,
      episodeNumbers: [1],
    })
  })
})
