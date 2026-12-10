import { expect, test } from 'bun:test'

import {
  catalogItem,
  inMemoryItems,
  inMemorySources,
  library,
  source,
} from '../../../test/support/assistant-fakes.ts'
import {
  inMemoryIdentifiedEpisodes,
  inMemoryReviewQueue,
} from '../../../test/support/review-queue-fakes.ts'
import type { LinkedItemInfo } from '../../core/metadata/linking.ts'
import { getReviewSourceFactory } from './get-review-source.ts'

const rows = [
  source('e1', { relativePath: 'Ours/Season 1/e1.mkv' }),
  source('e2', { relativePath: 'Ours/Season 1/e2.mkv', reviewReason: 'episode_not_found' }),
  source('e9', { relativePath: 'Ours/Season 2/e9.mkv' }),
  source('extra', { relativePath: 'Ours/Season 1/extra.mkv', reviewReason: 'no_episode_number' }),
  source('other-root', { relativePath: 'Ours/Season 1/e3.mkv', rootId: 'root-2' }),
  source('other-show', { relativePath: 'Theirs/e1.mkv' }),
  source('done', { relativePath: 'Ours/Season 1/e4.mkv', matchState: 'matched' }),
  source('other-library', { relativePath: 'Ours/Season 1/e5.mkv', libraryId: 'lib-2' }),
]

const items: (LinkedItemInfo & { title?: string; year?: number })[] = [
  { id: 'show', kind: 'series' },
  { id: 'season', kind: 'season', parentId: 'show', seasonNumber: 1 },
  { id: 'season-2', kind: 'season', parentId: 'show', seasonNumber: 2 },
  { id: 'episode', kind: 'episode', parentId: 'season', tmdbId: 7, episodeNumber: 1 },
  { id: 'episode-2', kind: 'episode', parentId: 'season', seasonNumber: 1, episodeNumber: 2 },
  { id: 'episode-9', kind: 'episode', parentId: 'season-2', seasonNumber: 2, episodeNumber: 1 },
  { id: 'episode-3', kind: 'episode', parentId: 'season', seasonNumber: 1, episodeNumber: 3 },
  { id: 'tmdb-show', kind: 'series', tmdbId: 99, title: 'Ours', year: 2021 },
  { id: 'tmdb-season', kind: 'season', parentId: 'tmdb-show', seasonNumber: 1 },
  { id: 'tmdb-e4', kind: 'episode', parentId: 'tmdb-season', seasonNumber: 1, episodeNumber: 4 },
]
const links = [
  { itemId: 'episode', sourceId: 'e1' },
  { itemId: 'ghost', sourceId: 'e1' },
  { itemId: 'episode-2', sourceId: 'e2' },
  { itemId: 'episode-9', sourceId: 'e9' },
  { itemId: 'episode-3', sourceId: 'other-root' },
  { itemId: 'tmdb-e4', sourceId: 'done' },
]

const { sources } = inMemorySources(rows)

const graph = {
  sources: () => rows,
  item: (id: string) => items.find((item) => item.id === id),
  linksOf: (sourceId: string) =>
    links.filter((link) => link.sourceId === sourceId).map((link) => link.itemId),
}

const getReviewSource = getReviewSourceFactory({
  sources,
  reviewQueue: inMemoryReviewQueue(graph),
  identifiedEpisodes: inMemoryIdentifiedEpisodes(graph),
  libraries: { list: () => [library('lib-1', 'Shows')] },
  items: inMemoryItems({ items, links }),
  visibleItems: {
    findVisible: ({ id }) =>
      id === 'episode' ? catalogItem('episode', { kind: 'episode', title: 'Pilot' }) : undefined,
  },
})

test('describes the file, the items it sits under, its series group and its folder', () => {
  const result = getReviewSource({ sourceId: 'e1' })

  expect(result.ok).toBe(true)
  if (!result.ok) return
  expect(result.value.source.id).toBe('e1')
  expect(result.value.library).toBe('Shows')
  expect(result.value.items).toEqual([
    { id: 'episode', kind: 'episode', title: 'Pilot', tmdbId: 7, episodeNumber: 1 },
  ])
  expect(result.value.seriesGroup.map((other) => other.id)).toEqual(['e1', 'e2', 'e9'])
  expect(result.value.sameFolderToReview.map((other) => other.id)).toEqual(['extra'])
})

test('suggests the show identified for the other episode files of its show folder (§7.8)', () => {
  const ours = { tmdbId: 99, title: 'Ours', year: 2021 }
  const suggested = (sourceId: string) => {
    const result = getReviewSource({ sourceId })
    return result.ok ? result.value.suggestedSeries : 'error'
  }
  expect(suggested('e1')).toEqual(ours)
  expect(suggested('extra')).toEqual(ours)
  expect(suggested('other-root')).toBeUndefined()
  expect(suggested('other-show')).toBeUndefined()
  expect(suggested('done')).toBeUndefined()
})

test('a file alone is its own group', () => {
  const result = getReviewSource({ sourceId: 'extra' })
  expect(result.ok && result.value.seriesGroup.map((other) => other.id)).toEqual(['extra'])
  expect(result.ok && result.value.sameFolderToReview.map((other) => other.id)).toEqual([
    'e2',
    'e1',
  ])
})

test('a file no longer to review has no group', () => {
  const result = getReviewSource({ sourceId: 'done' })
  expect(result.ok && result.value.seriesGroup).toEqual([])
})

test('refuses an unknown source', () => {
  expect(getReviewSource({ sourceId: 'nope' })).toMatchObject({
    ok: false,
    error: { code: 'source/not_found', context: { id: 'nope' } },
  })
})
