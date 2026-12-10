import { describe, expect, test } from 'bun:test'

import {
  DARK,
  episodeSource,
  localDark,
  movieSource,
  createReviewWorld as setup,
} from '../../../test/support/metadata-review-world.ts'

const world = () =>
  setup({
    sources: [
      movieSource('a1'),
      episodeSource(1, { reviewReason: 'no_match' }),
      episodeSource(2),
      episodeSource(3),
      movieSource('z1', { libraryId: 'lib-2', reviewReason: 'ambiguous_match' }),
      movieSource('m9', { matchState: 'manual' }),
      episodeSource(9, {
        relativePath: 'Dark/Season 1/Dark Special.mkv',
        parsed: { series: 'Dark' },
      }),
    ],
    ...localDark([1, 2, 3]),
  })

/** Dark already identified for one file of its show folder, and another show elsewhere. */
const identifiedDark = (extra: Parameters<typeof setup>[0]['sources'] = []) => {
  const local = localDark([1, 2, 3])
  return setup({
    sources: [
      episodeSource(1, { reviewReason: 'episode_not_found' }),
      episodeSource(2),
      episodeSource(4, { matchState: 'matched', reviewReason: undefined }),
      movieSource('loose', { relativePath: 'Dark/Dark Making Of.mkv' }),
      movieSource('a1'),
      ...extra,
    ],
    items: [
      ...local.items,
      { id: 't-series', kind: 'series', tmdbId: DARK, title: 'Dark', year: 2017 },
      { id: 't-season', kind: 'season', parentId: 't-series', seasonNumber: 1 },
      { id: 't-ep4', kind: 'episode', parentId: 't-season', seasonNumber: 1, episodeNumber: 4 },
    ],
    links: { ...local.links, e4: ['t-ep4'] },
  })
}

describe('the show suggested for a group (§7.8)', () => {
  test('the show identified for the other episode files of its show folder', () => {
    const page = identifiedDark().listReviewGroups({ limit: 50 })
    expect(
      page.items.map(({ first, suggestedSeries }) => [first.id, suggestedSeries ?? 'none']),
    ).toEqual([
      ['loose', { tmdbId: DARK, title: 'Dark', year: 2017 }],
      ['e1', { tmdbId: DARK, title: 'Dark', year: 2017 }],
      ['a1', 'none'],
    ])
  })

  test('none when the folder has episodes of two shows', () => {
    const world = identifiedDark([
      episodeSource(5, {
        relativePath: 'Dark/Season 2/Other S02E05.mkv',
        matchState: 'manual',
        reviewReason: undefined,
      }),
    ])
    world.items.repo.replaceLinks({ sourceId: 'e5', itemIds: ['o-ep'] })
    world.items.items.set('o-series', { id: 'o-series', kind: 'series', tmdbId: 1, title: 'Other' })
    world.items.items.set('o-season', { id: 'o-season', kind: 'season', parentId: 'o-series' })
    world.items.items.set('o-ep', { id: 'o-ep', kind: 'episode', parentId: 'o-season' })
    const page = world.listReviewGroups({ limit: 50 })
    expect(page.items.map(({ suggestedSeries }) => suggestedSeries)).toEqual([
      undefined,
      undefined,
      undefined,
    ])
  })

  test('in the files of a group too', () => {
    const result = identifiedDark().getReviewGroup({ sourceId: 'e2' })
    expect(result.ok && result.value.suggestedSeries).toEqual({
      tmdbId: DARK,
      title: 'Dark',
      year: 2017,
    })
    const alone = identifiedDark().getReviewGroup({ sourceId: 'a1' })
    expect(alone.ok && alone.value.suggestedSeries).toBeUndefined()
  })
})

describe('"To review" by series group (§7.8)', () => {
  test('one entry per group in the list order of files, with its first file; total in files', () => {
    const page = world().listReviewGroups({ limit: 50 })
    expect(page.total).toBe(6)
    expect(
      page.items.map(({ group, first }) => [first.id, group.files.map((file) => file.id)]),
    ).toEqual([
      ['z1', ['z1']],
      ['e9', ['e9']],
      ['e1', ['e1', 'e2', 'e3']],
      ['a1', ['a1']],
    ])
    expect(page.items[2]?.group.series).toEqual({ showId: 'l-series', showFolder: 'Dark' })
    expect(page.items[2]?.first).toMatchObject({ id: 'e1', rootPath: '/media', itemIds: ['l-ep1'] })
    expect(page.nextCursor).toBeUndefined()
  })

  test('pages of groups through the cursor', () => {
    const first = world().listReviewGroups({ limit: 2 })
    expect(first.items.map(({ first: file }) => file.id)).toEqual(['z1', 'e9'])
    expect(first.nextCursor).toBe('e9')
    const next = world().listReviewGroups({ limit: 2, cursor: 'e9' })
    expect(next.items.map(({ first: file }) => file.id)).toEqual(['e1', 'a1'])
    expect(next.nextCursor).toBeUndefined()
  })

  test('by library; with a reason, a group keeps its files of that reason', () => {
    const page = world().listReviewGroups({
      libraryId: 'lib',
      reviewReason: 'ambiguous_match',
      limit: 50,
    })
    expect(page.total).toBe(3)
    expect(page.items.map(({ group }) => group.files.map((file) => file.id))).toEqual([
      ['e9'],
      ['e2', 'e3'],
    ])
  })
})
