import { describe, expect, test } from 'bun:test'

import { ok } from '@projo/shared'

import { createManualClock } from '../../../../test/support/clock.ts'
import {
  createFakeTmdb,
  searchHit,
  tmdbEpisode,
  tmdbFailure,
  tmdbMovie,
  tmdbSeason,
  tmdbSeries,
} from '../../../../test/support/metadata-fakes.ts'
import type {
  TmdbApi,
  TmdbEpisodeGroup,
  TmdbMovie,
  TmdbSeason,
  TmdbSeries,
} from '../../../core/metadata/tmdb.ts'
import type { ParsedName } from '../../../core/naming/index.ts'
import { DETAILS_MAX_AGE_MS, resolveMatchFactory } from './resolve-match.ts'

const language = 'en-US'

const byId =
  <T extends { tmdbId: number }>(works: readonly T[]) =>
  async ({ tmdbId }: { tmdbId: number }) => {
    const found = works.find((work) => work.tmdbId === tmdbId)
    return found === undefined ? tmdbFailure('metadata/tmdb_not_found') : ok(found)
  }

const setup = (overrides: Partial<TmdbApi> = {}) => {
  const fake = createFakeTmdb(overrides)
  const clock = createManualClock()
  const resolveMatch = resolveMatchFactory({ tmdb: fake.tmdb, clock })
  return { ...fake, clock, resolveMatch }
}

const movies = (list: TmdbMovie[]) => ({ movie: byId(list) })
const seriesWith = (series: TmdbSeries, seasons: TmdbSeason[] = [tmdbSeason()]) => ({
  series: byId([series]),
  season: async ({ seasonNumber }: { seasonNumber: number }) => {
    const found = seasons.find((season) => season.seasonNumber === seasonNumber)
    return found === undefined ? tmdbFailure('metadata/tmdb_not_found') : ok(found)
  },
})

const resolveMovie = (world: ReturnType<typeof setup>, parsed: ParsedName) =>
  world.resolveMatch.resolve({ classification: 'movie', parsed, language })
const resolveEpisode = (world: ReturnType<typeof setup>, parsed: ParsedName, lang = language) =>
  world.resolveMatch.resolve({ classification: 'episode', parsed, language: lang })

describe('movies by tag', () => {
  test('a TMDB id tag fetches the movie without searching', async () => {
    const world = setup(movies([tmdbMovie()]))
    const resolved = await resolveMovie(world, { title: 'Whatever', ids: { tmdb: 27205 } })
    expect(resolved).toEqual(ok({ kind: 'movie', movie: tmdbMovie() }))
    expect(world.callsTo('searchMovies')).toEqual([])
    expect(world.callsTo('movie')).toEqual([
      { tmdbId: 27205, language, maxAgeMs: DETAILS_MAX_AGE_MS },
    ])
  })

  test('an IMDb id goes through /find; one TMDB does not know falls back to the TVDB id', async () => {
    const world = setup({
      ...movies([tmdbMovie()]),
      find: async ({ source }) =>
        source === 'imdb_id'
          ? tmdbFailure('metadata/tmdb_not_found')
          : ok({ movieIds: [27205], seriesIds: [] }),
    })
    const resolved = await resolveMovie(world, { title: 'X', ids: { imdb: 'tt1375666', tvdb: 7 } })
    expect(resolved.ok && resolved.value.kind).toBe('movie')
    expect(world.callsTo('find')).toEqual([
      { externalId: 'tt1375666', source: 'imdb_id' },
      { externalId: '7', source: 'tvdb_id' },
    ])
  })

  test('a /find failure other than not found stops the resolution', async () => {
    const world = setup({ find: async () => tmdbFailure('metadata/tmdb_unavailable') })
    const resolved = await resolveMovie(world, { title: 'Inception', ids: { imdb: 'tt1' } })
    expect(resolved).toMatchObject({ ok: false, error: { code: 'metadata/tmdb_unavailable' } })
    expect(world.callsTo('searchMovies')).toEqual([])
  })

  test('a tagged id unknown to TMDB falls back to the title search', async () => {
    const world = setup({
      ...movies([tmdbMovie()]),
      searchMovies: async () => ok([searchHit()]),
    })
    const resolved = await resolveMovie(world, {
      title: 'Inception',
      year: 2010,
      ids: { tmdb: 1 },
    })
    expect(resolved).toEqual(ok({ kind: 'movie', movie: tmdbMovie() }))
    expect(world.callsTo('searchMovies')).toHaveLength(1)
  })

  test('a tagged movie TMDB cannot serve right now is an error, not a search', async () => {
    const world = setup({ movie: async () => tmdbFailure('metadata/tmdb_unauthorized') })
    const resolved = await resolveMovie(world, { title: 'Inception', ids: { tmdb: 27205 } })
    expect(resolved).toMatchObject({ ok: false, error: { code: 'metadata/tmdb_unauthorized' } })
    expect(world.callsTo('searchMovies')).toEqual([])
  })
})

describe('movies by title', () => {
  test('no title: no_match without asking TMDB', async () => {
    const world = setup()
    expect(await resolveMovie(world, { title: '  ' })).toEqual(
      ok({ kind: 'review', reason: 'no_match' }),
    )
    expect(world.calls).toEqual([])
  })

  test('the best candidate is fetched in the asked language', async () => {
    const world = setup({
      ...movies([tmdbMovie()]),
      searchMovies: async () => ok([searchHit()]),
    })
    const resolved = await resolveMovie(world, { title: 'Inception', year: 2010 })
    expect(resolved).toEqual(ok({ kind: 'movie', movie: tmdbMovie() }))
    expect(world.callsTo('searchMovies')).toEqual([{ query: 'Inception', year: 2010, language }])
  })

  test('nothing that year: searched again without the year', async () => {
    const world = setup({
      ...movies([tmdbMovie()]),
      searchMovies: async ({ year }) => ok(year === undefined ? [searchHit({ year: 2011 })] : []),
    })
    const resolved = await resolveMovie(world, { title: 'Inception', year: 2010 })
    expect(resolved.ok && resolved.value.kind).toBe('movie')
    expect(world.callsTo('searchMovies')).toEqual([
      { query: 'Inception', year: 2010, language },
      { query: 'Inception', language },
    ])
  })

  test('a saga prefix is searched alone when the full title finds nothing', async () => {
    const world = setup({
      ...movies([tmdbMovie({ tmdbId: 11, title: 'Star Wars' })]),
      searchMovies: async ({ query }) =>
        ok(
          query === 'Star Wars' ? [searchHit({ tmdbId: 11, title: 'Star Wars', year: 1977 })] : [],
        ),
    })
    await resolveMovie(world, { title: 'Star Wars - Episode IV' })
    expect(world.callsTo('searchMovies').map((call) => call.query)).toEqual([
      'Star Wars - Episode IV',
      'Star Wars',
    ])
  })

  test('without a good candidate, the alternative titles of the best three are consulted', async () => {
    const hits = [1, 2, 3, 4].map((tmdbId) =>
      searchHit({ tmdbId, title: `Unrelated ${tmdbId}`, year: 1999, popularity: 10 - tmdbId }),
    )
    const world = setup({
      ...movies([tmdbMovie({ tmdbId: 2, title: 'Le Fabuleux Destin' })]),
      searchMovies: async () => ok(hits),
      alternativeTitles: async ({ tmdbId }) =>
        tmdbId === 1 ? tmdbFailure('metadata/tmdb_not_found') : ok(tmdbId === 2 ? ['Amelie'] : []),
    })
    const resolved = await resolveMovie(world, { title: 'Amelie', year: 1999 })
    expect(resolved.ok && resolved.value.kind === 'movie' && resolved.value.movie.tmdbId).toBe(2)
    expect(world.callsTo('alternativeTitles')).toHaveLength(3)
  })

  test('an alternative titles failure other than not found is an error', async () => {
    const world = setup({
      searchMovies: async () => ok([searchHit({ title: 'Unrelated' })]),
      alternativeTitles: async () => tmdbFailure('metadata/tmdb_invalid_response'),
    })
    expect(await resolveMovie(world, { title: 'Amelie' })).toMatchObject({
      ok: false,
      error: { code: 'metadata/tmdb_invalid_response' },
    })
  })

  test('nothing close enough: no_match', async () => {
    const world = setup({ searchMovies: async () => ok([searchHit({ title: 'Unrelated' })]) })
    expect(await resolveMovie(world, { title: 'Amelie' })).toEqual(
      ok({ kind: 'review', reason: 'no_match' }),
    )
  })

  test('two equally strong candidates: ambiguous_match with the candidates', async () => {
    const twins = [
      searchHit({ tmdbId: 1, title: 'Solaris', year: 2002, voteCount: 100, popularity: 10 }),
      searchHit({ tmdbId: 2, title: 'Solaris', year: 2002, voteCount: 90, popularity: 10 }),
    ]
    const world = setup({ searchMovies: async () => ok(twins) })
    const resolved = await resolveMovie(world, { title: 'Solaris', year: 2002 })
    expect(resolved).toMatchObject({
      ok: true,
      value: { kind: 'review', reason: 'ambiguous_match' },
    })
    expect(
      resolved.ok && resolved.value.kind === 'review' && resolved.value.candidates?.length,
    ).toBe(2)
    expect(world.callsTo('movie')).toEqual([])
  })

  test('a search failure is an error', async () => {
    const world = setup({ searchMovies: async () => tmdbFailure('metadata/tmdb_key_missing') })
    expect(await resolveMovie(world, { title: 'Inception' })).toMatchObject({
      ok: false,
      error: { code: 'metadata/tmdb_key_missing' },
    })
  })

  test('details missing in the language are completed from en-US', async () => {
    const world = setup({
      movie: async ({ language: lang }) =>
        ok(lang === 'en-US' ? tmdbMovie() : tmdbMovie({ title: 'Origine', overview: '' })),
      searchMovies: async () => ok([searchHit()]),
    })
    const resolved = await world.resolveMatch.resolve({
      classification: 'movie',
      parsed: { title: 'Inception', year: 2010 },
      language: 'fr-FR',
    })
    expect(resolved.ok && resolved.value.kind === 'movie' && resolved.value.movie).toMatchObject({
      title: 'Origine',
      overview: tmdbMovie().overview,
    })
  })
})

describe('episodes', () => {
  const dark = tmdbSeries()
  const darkHit = searchHit({ tmdbId: dark.tmdbId, title: 'Dark', year: 2017 })

  test('the series found by name, then its season, then the episode', async () => {
    const world = setup({ ...seriesWith(dark), searchSeries: async () => ok([darkHit]) })
    const resolved = await resolveEpisode(world, { series: 'Dark', season: 1, episode: 2 })
    expect(resolved).toEqual(
      ok({ kind: 'episodes', series: dark, season: tmdbSeason(), episodes: [tmdbEpisode(2)] }),
    )
  })

  test('a file holding a span of episodes resolves each of them', async () => {
    const world = setup({ ...seriesWith(dark), searchSeries: async () => ok([darkHit]) })
    const resolved = await resolveEpisode(world, {
      series: 'Dark',
      season: 1,
      episode: 1,
      episodeEnd: 2,
    })
    expect(resolved.ok && resolved.value.kind === 'episodes' && resolved.value.episodes).toEqual([
      tmdbEpisode(1),
      tmdbEpisode(2),
    ])
  })

  test('a TVDB id tag skips the series search', async () => {
    const world = setup({
      ...seriesWith(dark),
      find: async () => ok({ movieIds: [], seriesIds: [dark.tmdbId] }),
    })
    const resolved = await resolveEpisode(world, { series: 'X', episode: 1, ids: { tvdb: 1 } })
    expect(resolved.ok && resolved.value.kind).toBe('episodes')
    expect(world.callsTo('searchSeries')).toEqual([])
  })

  test('no series name: no_match', async () => {
    const world = setup()
    expect(await resolveEpisode(world, { episode: 1 })).toEqual(
      ok({ kind: 'review', reason: 'no_match' }),
    )
  })

  test('the series lookup is remembered 30 minutes per name, year and language', async () => {
    const world = setup({ ...seriesWith(dark), searchSeries: async () => ok([darkHit]) })
    await resolveEpisode(world, { series: 'Dark', episode: 1 })
    await resolveEpisode(world, { series: 'DARK', episode: 2 })
    expect(world.callsTo('searchSeries')).toHaveLength(1)
    await resolveEpisode(world, { series: 'Dark', episode: 2 }, 'en-GB')
    expect(world.callsTo('searchSeries')).toHaveLength(2)
    world.clock.advance(30 * 60_000 + 1)
    await resolveEpisode(world, { series: 'Dark', episode: 3 })
    expect(world.callsTo('searchSeries')).toHaveLength(3)
  })

  test('a series lookup ending in review is remembered too', async () => {
    const world = setup()
    expect(await resolveEpisode(world, { series: 'Nothing', episode: 1 })).toEqual(
      ok({ kind: 'review', reason: 'no_match' }),
    )
    await resolveEpisode(world, { series: 'Nothing', episode: 2 })
    expect(world.callsTo('searchSeries')).toHaveLength(1)
  })

  test('a series search failure is not remembered', async () => {
    let failing = true
    const world = setup({
      ...seriesWith(dark),
      searchSeries: async () => (failing ? tmdbFailure() : ok([darkHit])),
    })
    expect((await resolveEpisode(world, { series: 'Dark', episode: 1 })).ok).toBe(false)
    failing = false
    expect((await resolveEpisode(world, { series: 'Dark', episode: 1 })).ok).toBe(true)
  })

  test('absolute numbering in a series with one regular season resolves in it', async () => {
    const world = setup({
      ...seriesWith(
        tmdbSeries({
          seasons: [
            { seasonNumber: 0, episodeCount: 2 },
            { seasonNumber: 1, episodeCount: 10 },
          ],
        }),
      ),
      find: async () => ok({ movieIds: [], seriesIds: [dark.tmdbId] }),
    })
    const resolved = await resolveEpisode(world, { absoluteEpisode: 3, ids: { imdb: 'tt1' } })
    expect(resolved.ok && resolved.value.kind === 'episodes' && resolved.value.episodes).toEqual([
      tmdbEpisode(3),
    ])
  })

  test('absolute numbering across several seasons goes to review', async () => {
    const world = setup({
      ...seriesWith(
        tmdbSeries({
          seasons: [
            { seasonNumber: 1, episodeCount: 10 },
            { seasonNumber: 2, episodeCount: 8 },
          ],
        }),
      ),
      find: async () => ok({ movieIds: [], seriesIds: [dark.tmdbId] }),
    })
    expect(await resolveEpisode(world, { absoluteEpisode: 12, ids: { imdb: 'tt1' } })).toEqual(
      ok({ kind: 'review', reason: 'absolute_numbering' }),
    )
  })

  test('no episode number at all: episode_not_found', async () => {
    const world = setup({ ...seriesWith(dark), searchSeries: async () => ok([darkHit]) })
    expect(await resolveEpisode(world, { series: 'Dark', season: 1 })).toEqual(
      ok({ kind: 'review', reason: 'episode_not_found' }),
    )
  })

  test('a season TMDB does not have: episode_not_found', async () => {
    const world = setup({ ...seriesWith(dark), searchSeries: async () => ok([darkHit]) })
    expect(await resolveEpisode(world, { series: 'Dark', season: 7, episode: 1 })).toEqual(
      ok({ kind: 'review', reason: 'episode_not_found' }),
    )
  })

  test('a season TMDB cannot serve right now is an error', async () => {
    const world = setup({
      series: byId([dark]),
      season: async () => tmdbFailure(),
      searchSeries: async () => ok([darkHit]),
    })
    expect(await resolveEpisode(world, { series: 'Dark', episode: 1 })).toMatchObject({
      ok: false,
      error: { code: 'metadata/tmdb_unavailable' },
    })
  })

  test('an episode missing from the stored season reloads it fresh before giving up', async () => {
    const world = setup({
      series: byId([dark]),
      season: async ({ maxAgeMs }) =>
        ok(maxAgeMs === 0 ? tmdbSeason({ episodes: [tmdbEpisode(9)] }) : tmdbSeason()),
      searchSeries: async () => ok([darkHit]),
    })
    const resolved = await resolveEpisode(world, { series: 'Dark', episode: 9 })
    expect(resolved.ok && resolved.value.kind === 'episodes' && resolved.value.episodes).toEqual([
      tmdbEpisode(9),
    ])
    expect(world.callsTo('season').map((call) => call.maxAgeMs)).toEqual([DETAILS_MAX_AGE_MS, 0])
  })

  test('an episode TMDB does not list even fresh: episode_not_found', async () => {
    const world = setup({ ...seriesWith(dark), searchSeries: async () => ok([darkHit]) })
    expect(await resolveEpisode(world, { series: 'Dark', episode: 42 })).toEqual(
      ok({ kind: 'review', reason: 'episode_not_found' }),
    )
  })

  test('a series TMDB cannot serve is an error', async () => {
    const world = setup({
      series: async () => tmdbFailure('metadata/tmdb_unauthorized'),
      searchSeries: async () => ok([darkHit]),
    })
    expect(await resolveEpisode(world, { series: 'Dark', episode: 1 })).toMatchObject({
      ok: false,
      error: { code: 'metadata/tmdb_unauthorized' },
    })
  })
})

describe('titles ending with complete-set markers (withoutMarkers, §9.2)', () => {
  const missionComplete = searchHit({ tmdbId: 501, title: 'Mission Complete', year: 2019 })
  const visiteurs = searchHit({ tmdbId: 11687, title: 'Les Visiteurs', year: 1993 })

  test('the full title found: the title without markers is never searched', async () => {
    const world = setup({
      ...movies([tmdbMovie({ tmdbId: 501, title: 'Mission Complete' })]),
      searchMovies: async ({ query }) =>
        ok(
          query === 'Mission Complete'
            ? [missionComplete]
            : [searchHit({ tmdbId: 502, title: 'Mission', year: 2019 })],
        ),
    })
    const resolved = await resolveMovie(world, {
      title: 'Mission Complete',
      withoutMarkers: 'Mission',
      year: 2019,
    })
    expect(resolved.ok && resolved.value.kind === 'movie' && resolved.value.movie.tmdbId).toBe(501)
    expect(world.callsTo('searchMovies')).toEqual([
      { query: 'Mission Complete', year: 2019, language },
    ])
  })

  test('the full title finds nothing: the same searches run with the title without markers', async () => {
    const world = setup({
      ...movies([tmdbMovie({ tmdbId: 11687, title: 'Les Visiteurs' })]),
      searchMovies: async ({ query, year }) =>
        ok(query === 'Les Visiteurs' && year === undefined ? [visiteurs] : []),
    })
    const resolved = await resolveMovie(world, {
      title: 'Les Visiteurs Intégrale',
      withoutMarkers: 'Les Visiteurs',
      year: 1993,
    })
    expect(resolved.ok && resolved.value.kind === 'movie' && resolved.value.movie.tmdbId).toBe(
      11687,
    )
    expect(world.callsTo('searchMovies')).toEqual([
      { query: 'Les Visiteurs Intégrale', year: 1993, language },
      { query: 'Les Visiteurs Intégrale', language },
      { query: 'Les Visiteurs', year: 1993, language },
      { query: 'Les Visiteurs', language },
    ])
  })

  test('candidates are scored against the full title, then against the shorter one', async () => {
    const world = setup({
      ...movies([tmdbMovie({ tmdbId: 11687, title: 'Les Visiteurs' })]),
      searchMovies: async () => ok([visiteurs]),
    })
    const resolved = await resolveMovie(world, {
      title: 'Les Visiteurs Intégrale',
      withoutMarkers: 'Les Visiteurs',
    })
    expect(resolved.ok && resolved.value.kind === 'movie' && resolved.value.movie.tmdbId).toBe(
      11687,
    )
    expect(world.callsTo('searchMovies').map((call) => call.query)).toEqual([
      'Les Visiteurs Intégrale',
      'Les Visiteurs',
    ])
    expect(world.callsTo('alternativeTitles')).toEqual([{ kind: 'movie', tmdbId: 11687 }])
  })

  test('neither finds anything: no_match', async () => {
    const world = setup()
    expect(
      await resolveMovie(world, { title: 'Nothing Complete', withoutMarkers: 'Nothing' }),
    ).toEqual(ok({ kind: 'review', reason: 'no_match' }))
    expect(world.callsTo('searchMovies').map((call) => call.query)).toEqual([
      'Nothing Complete',
      'Nothing',
    ])
  })

  test('the full title ambiguous: stays ambiguous, no second pass', async () => {
    const twins = [
      searchHit({ tmdbId: 1, title: 'Solaris Complete', year: 2002, voteCount: 100 }),
      searchHit({ tmdbId: 2, title: 'Solaris Complete', year: 2002, voteCount: 90 }),
    ]
    const world = setup({
      searchMovies: async ({ query }) =>
        ok(query === 'Solaris' ? [searchHit({ tmdbId: 3, title: 'Solaris', year: 2002 })] : twins),
    })
    const resolved = await resolveMovie(world, {
      title: 'Solaris Complete',
      withoutMarkers: 'Solaris',
      year: 2002,
    })
    expect(resolved).toMatchObject({
      ok: true,
      value: { kind: 'review', reason: 'ambiguous_match' },
    })
    expect(world.callsTo('searchMovies').map((call) => call.query)).toEqual(['Solaris Complete'])
  })

  test('a search failure in the second pass is an error', async () => {
    const world = setup({
      searchMovies: async ({ query }) =>
        query === 'Les Visiteurs' ? tmdbFailure('metadata/tmdb_unavailable') : ok([]),
    })
    expect(
      await resolveMovie(world, {
        title: 'Les Visiteurs Intégrale',
        withoutMarkers: 'Les Visiteurs',
      }),
    ).toMatchObject({ ok: false, error: { code: 'metadata/tmdb_unavailable' } })
  })

  test('without withoutMarkers, a title finding nothing is searched once, as before', async () => {
    const world = setup()
    expect(await resolveMovie(world, { title: 'Les Visiteurs Intégrale' })).toEqual(
      ok({ kind: 'review', reason: 'no_match' }),
    )
    expect(world.callsTo('searchMovies')).toEqual([{ query: 'Les Visiteurs Intégrale', language }])
  })

  describe('series', () => {
    const dbs = tmdbSeries({ tmdbId: 62715, title: 'Dragon Ball Super' })
    const dbsHit = searchHit({ tmdbId: 62715, title: 'Dragon Ball Super', year: 2015 })
    const parsed = (episode: number): ParsedName => ({
      series: 'Dragon Ball Super Intégral',
      withoutMarkers: 'Dragon Ball Super',
      season: 1,
      episode,
    })

    test('the full name finds nothing: found without markers, then remembered', async () => {
      const world = setup({
        ...seriesWith(dbs),
        searchSeries: async ({ query }) => ok(query === 'Dragon Ball Super' ? [dbsHit] : []),
      })
      const first = await resolveEpisode(world, parsed(1))
      expect(first.ok && first.value.kind === 'episodes' && first.value.series.tmdbId).toBe(62715)
      expect(world.callsTo('searchSeries').map((call) => call.query)).toEqual([
        'Dragon Ball Super Intégral',
        'Dragon Ball Super',
      ])
      const second = await resolveEpisode(world, parsed(2))
      expect(second.ok && second.value.kind === 'episodes' && second.value.episodes).toEqual([
        tmdbEpisode(2),
      ])
      expect(world.callsTo('searchSeries')).toHaveLength(2)
    })

    test('the full name found: never searched without markers', async () => {
      const full = searchHit({ tmdbId: 62715, title: 'Dragon Ball Super Intégral', year: 2015 })
      const world = setup({ ...seriesWith(dbs), searchSeries: async () => ok([full]) })
      const resolved = await resolveEpisode(world, parsed(1))
      expect(resolved.ok && resolved.value.kind).toBe('episodes')
      expect(world.callsTo('searchSeries').map((call) => call.query)).toEqual([
        'Dragon Ball Super Intégral',
      ])
    })

    test('the full name ambiguous: stays ambiguous, no second pass, remembered', async () => {
      const twins = [1, 2].map((tmdbId) =>
        searchHit({ tmdbId, title: 'Dragon Ball Super Intégral', voteCount: 100 - tmdbId }),
      )
      const world = setup({
        searchSeries: async ({ query }) => ok(query === 'Dragon Ball Super' ? [dbsHit] : twins),
      })
      expect(await resolveEpisode(world, parsed(1))).toMatchObject({
        ok: true,
        value: { kind: 'review', reason: 'ambiguous_match' },
      })
      await resolveEpisode(world, parsed(2))
      expect(world.callsTo('searchSeries').map((call) => call.query)).toEqual([
        'Dragon Ball Super Intégral',
      ])
    })

    test('neither finds anything: no_match, remembered for both passes', async () => {
      const world = setup()
      expect(await resolveEpisode(world, parsed(1))).toEqual(
        ok({ kind: 'review', reason: 'no_match' }),
      )
      await resolveEpisode(world, parsed(2))
      expect(world.callsTo('searchSeries')).toHaveLength(2)
    })
  })
})

describe('chosen by the admin', () => {
  test('movie(id) fetches that movie; an unknown id is an error', async () => {
    const world = setup(movies([tmdbMovie()]))
    expect(await world.resolveMatch.movie(27205, language)).toEqual(
      ok({ kind: 'movie', movie: tmdbMovie() }),
    )
    expect(await world.resolveMatch.movie(1, language)).toMatchObject({
      ok: false,
      error: { code: 'metadata/tmdb_not_found' },
    })
  })

  test('episodes(id, at) uses the given season and episode over the parsed ones', async () => {
    const world = setup(seriesWith(tmdbSeries(), [tmdbSeason({ seasonNumber: 2, tmdbId: 902 })]))
    const resolved = await world.resolveMatch.episodes(
      70523,
      { series: 'Dark', season: 1, episode: 1 },
      language,
      { seasonNumber: 2, episodeNumber: 3 },
    )
    expect(resolved.ok && resolved.value.kind === 'episodes' && resolved.value.season.tmdbId).toBe(
      902,
    )
    expect(resolved.ok && resolved.value.kind === 'episodes' && resolved.value.episodes).toEqual([
      tmdbEpisode(3),
    ])
    expect(world.callsTo('searchSeries')).toEqual([])
  })
})

describe('season split differently from TMDB (episode groups, §8.2, §9.2)', () => {
  const lagoon = tmdbSeries({
    tmdbId: 12598,
    title: 'Black Lagoon',
    seasons: [
      { seasonNumber: 0, episodeCount: 5 },
      { seasonNumber: 1, episodeCount: 24 },
    ],
  })
  const lagoonSeason = tmdbSeason({
    tmdbId: 36000,
    episodes: Array.from({ length: 24 }, (_, i) => tmdbEpisode(i + 1)),
  })
  const run = (from: number, to: number, season = 1) =>
    Array.from({ length: to - from + 1 }, (_, i) => ({
      seasonNumber: season,
      episodeNumber: from + i,
      order: i,
    }))
  const dvd: TmdbEpisodeGroup = {
    id: 'dvd',
    type: 3,
    groups: [
      { order: 0, episodes: run(1, 5, 0) },
      { order: 1, episodes: run(1, 12) },
      { order: 2, episodes: run(13, 24) },
    ],
  }
  const absolute: TmdbEpisodeGroup = {
    id: 'absolute',
    type: 2,
    groups: [{ order: 1, episodes: run(1, 24) }],
  }
  const swapped: TmdbEpisodeGroup = {
    id: 'production',
    type: 6,
    groups: [
      { order: 1, episodes: run(1, 12) },
      { order: 2, episodes: [...run(13, 22), ...run(24, 24), ...run(23, 23)] },
    ],
  }
  const summaryOf = (group: TmdbEpisodeGroup) => ({ id: group.id, type: group.type })

  const lagoonWorld = (orderings: TmdbEpisodeGroup[], overrides: Partial<TmdbApi> = {}) =>
    setup({
      ...seriesWith(lagoon, [lagoonSeason]),
      searchSeries: async () =>
        ok([searchHit({ tmdbId: lagoon.tmdbId, title: 'Black Lagoon', year: 2006 })]),
      episodeGroups: async () => ok(orderings.map(summaryOf)),
      episodeGroup: async ({ groupId }) => {
        const found = orderings.find((group) => group.id === groupId)
        return found === undefined ? tmdbFailure('metadata/tmdb_not_found') : ok(found)
      },
      ...overrides,
    })

  const episodesOf = (resolved: Awaited<ReturnType<typeof resolveEpisode>>) =>
    resolved.ok && resolved.value.kind === 'episodes'
      ? resolved.value.episodes.map((e) => e.episodeNumber)
      : resolved

  test('a season TMDB lacks: the file is read in the orderings, linked to TMDB S01E13', async () => {
    const world = lagoonWorld([dvd, absolute])
    const resolved = await resolveEpisode(world, { series: 'Black Lagoon', season: 2, episode: 1 })
    expect(resolved).toEqual(
      ok({
        kind: 'episodes',
        series: lagoon,
        season: lagoonSeason,
        episodes: [tmdbEpisode(13)],
        remapped: { seasonNumber: 1, episodeNumber: 13 },
      }),
    )
    expect(world.callsTo('season').map((call) => call.seasonNumber)).toEqual([2, 1])
    expect(world.callsTo('episodeGroups')).toEqual([
      { seriesTmdbId: 12598, maxAgeMs: DETAILS_MAX_AGE_MS },
    ])
    expect(world.callsTo('episodeGroup')).toEqual([
      { groupId: 'dvd', maxAgeMs: DETAILS_MAX_AGE_MS },
    ])
  })

  test('an episode TMDB lacks in a season it has is read in the orderings too', async () => {
    const world = lagoonWorld([dvd])
    const resolved = await resolveEpisode(world, {
      series: 'Black Lagoon',
      season: 2,
      episode: 3,
      episodeEnd: 4,
    })
    expect(episodesOf(resolved)).toEqual([15, 16])
    const second = await world.resolveMatch.episodes(
      12598,
      { series: 'Black Lagoon', season: 1, episode: 30 },
      language,
    )
    expect(second).toEqual(ok({ kind: 'review', reason: 'episode_not_found' }))
  })

  test('an episode TMDB has: the orderings are never asked', async () => {
    const world = lagoonWorld([dvd])
    const resolved = await resolveEpisode(world, { series: 'Black Lagoon', season: 1, episode: 5 })
    expect(episodesOf(resolved)).toEqual([5])
    expect(world.callsTo('episodeGroups')).toEqual([])
  })

  test('the orderings of a show are read once for the whole scan', async () => {
    const world = lagoonWorld([dvd])
    for (const episode of [1, 2, 3]) {
      await resolveEpisode(world, { series: 'Black Lagoon', season: 2, episode })
    }
    expect(world.callsTo('episodeGroups')).toHaveLength(1)
    expect(world.callsTo('episodeGroup')).toHaveLength(1)
  })

  test('orderings disagreeing on the position: episode_not_found', async () => {
    const world = lagoonWorld([dvd, swapped])
    expect(await resolveEpisode(world, { series: 'Black Lagoon', season: 2, episode: 11 })).toEqual(
      ok({ kind: 'review', reason: 'episode_not_found' }),
    )
    expect(
      episodesOf(await resolveEpisode(world, { series: 'Black Lagoon', season: 2, episode: 1 })),
    ).toEqual([13])
  })

  test('no ordering, or none with that position: episode_not_found', async () => {
    const none = lagoonWorld([absolute])
    expect(await resolveEpisode(none, { series: 'Black Lagoon', season: 2, episode: 1 })).toEqual(
      ok({ kind: 'review', reason: 'episode_not_found' }),
    )
    expect(none.callsTo('episodeGroup')).toEqual([])
    const short = lagoonWorld([dvd])
    expect(await resolveEpisode(short, { series: 'Black Lagoon', season: 3, episode: 1 })).toEqual(
      ok({ kind: 'review', reason: 'episode_not_found' }),
    )
  })

  test('numbers typed by the admin over the name are never remapped', async () => {
    const world = lagoonWorld([dvd])
    const typed = await world.resolveMatch.episodes(
      12598,
      { series: 'Black Lagoon', season: 2, episode: 1 },
      language,
      { seasonNumber: 2, episodeNumber: 2 },
    )
    expect(typed).toEqual(ok({ kind: 'review', reason: 'episode_not_found' }))
    expect(world.callsTo('episodeGroups')).toEqual([])
  })

  test("the admin keeping the name's numbers: remapped like an automatic match", async () => {
    const world = lagoonWorld([dvd])
    const kept = await world.resolveMatch.episodes(
      12598,
      { series: 'Black Lagoon', season: 2, episode: 1 },
      language,
      { seasonNumber: 2, episodeNumber: 1 },
    )
    expect(kept.ok && kept.value.kind === 'episodes' && kept.value.remapped).toEqual({
      seasonNumber: 1,
      episodeNumber: 13,
    })
  })

  test('absolute numbering is never remapped', async () => {
    const world = lagoonWorld([dvd])
    expect(await resolveEpisode(world, { series: 'Black Lagoon', absoluteEpisode: 30 })).toEqual(
      ok({ kind: 'review', reason: 'episode_not_found' }),
    )
    expect(world.callsTo('episodeGroups')).toEqual([])
  })

  test('the orderings TMDB cannot serve right now: an error, asked again next time', async () => {
    let down = true
    const world = lagoonWorld([dvd], {
      episodeGroups: async () => (down ? tmdbFailure() : ok([summaryOf(dvd)])),
    })
    const parsed = { series: 'Black Lagoon', season: 2, episode: 1 }
    expect(await resolveEpisode(world, parsed)).toMatchObject({
      ok: false,
      error: { code: 'metadata/tmdb_unavailable' },
    })
    down = false
    expect(episodesOf(await resolveEpisode(world, parsed))).toEqual([13])
    expect(world.callsTo('episodeGroups')).toHaveLength(2)
  })

  test('a group gone is skipped; a malformed one leaves nothing to trust', async () => {
    const gone = lagoonWorld([dvd], {
      episodeGroups: async () => ok([{ id: 'deleted', type: 3 }, summaryOf(dvd)]),
    })
    const parsed = { series: 'Black Lagoon', season: 2, episode: 1 }
    expect(episodesOf(await resolveEpisode(gone, parsed))).toEqual([13])
    const malformed = lagoonWorld([dvd], {
      episodeGroups: async () => ok([{ id: 'broken', type: 3 }, summaryOf(dvd)]),
      episodeGroup: async ({ groupId }) =>
        groupId === 'broken' ? tmdbFailure('metadata/tmdb_invalid_response') : ok(dvd),
    })
    expect(await resolveEpisode(malformed, parsed)).toEqual(
      ok({ kind: 'review', reason: 'episode_not_found' }),
    )
  })

  test('a mapped episode TMDB no longer lists: episode_not_found', async () => {
    const world = lagoonWorld([dvd], {
      season: async ({ seasonNumber }) =>
        seasonNumber === 1
          ? ok(tmdbSeason({ episodes: [tmdbEpisode(1)] }))
          : tmdbFailure('metadata/tmdb_not_found'),
    })
    expect(await resolveEpisode(world, { series: 'Black Lagoon', season: 2, episode: 1 })).toEqual(
      ok({ kind: 'review', reason: 'episode_not_found' }),
    )
  })
})
