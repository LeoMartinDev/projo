import { describe, expect, test } from 'bun:test'

import {
  type IdentifiedEpisodeFile,
  type IdentifiedEpisodes,
  seriesSuggestions,
  type SuggestedSeries,
} from './series-suggestion.ts'

const gangs: SuggestedSeries = { tmdbId: 85021, title: 'Gangs of London', year: 2020 }
const other: SuggestedSeries = { tmdbId: 1, title: 'Other' }

const identifiedIn = (files: Record<string, IdentifiedEpisodeFile[]>) => {
  const reads: { rootId: string; folder: string }[] = []
  const port: IdentifiedEpisodes = {
    under: ({ rootId, folder }) => {
      reads.push({ rootId, folder })
      return (files[rootId] ?? []).filter(
        (file) => folder === '' || file.relativePath.startsWith(`${folder}/`),
      )
    },
  }
  return { port, reads }
}

const file = (relativePath: string, series: SuggestedSeries) => ({ relativePath, series })

describe('the show suggested for a file to review (§7.8)', () => {
  test('the one TMDB show of the identified episodes of its show folder, same root', () => {
    const { port } = identifiedIn({
      root: [
        file('Gangs of London S01 (2020) VF/Gangs.Of.London.2020.S01e01.mkv', gangs),
        file('Gangs of London S01 (2020) VF/Gangs.Of.London.2020.S01e02.mkv', gangs),
      ],
    })
    const suggest = seriesSuggestions(port)
    expect(
      suggest({
        rootId: 'root',
        relativePath: 'Gangs of London S01 (2020) VF/Gangs.Of.London.2020.S01e10.mkv',
      }),
    ).toEqual(gangs)
    expect(suggest({ rootId: 'elsewhere', relativePath: 'Gangs of London/x.mkv' })).toBeUndefined()
  })

  test('the show folder is the folder above the season folder', () => {
    const { port, reads } = identifiedIn({
      root: [file('Speed Grapher/Season 1/Speed Grapher S01E01.mkv', gangs)],
    })
    expect(
      seriesSuggestions(port)({
        rootId: 'root',
        relativePath: 'Speed Grapher/Season 2/Speed Grapher 15.mkv',
      }),
    ).toEqual(gangs)
    expect(reads).toEqual([{ rootId: 'root', folder: 'Speed Grapher' }])
  })

  test('nothing when the folder holds no identified episode, or episodes of several shows', () => {
    const { port } = identifiedIn({
      root: [file('Mixed/a.mkv', gangs), file('Mixed/b.mkv', other)],
    })
    const suggest = seriesSuggestions(port)
    expect(suggest({ rootId: 'root', relativePath: 'Mixed/c.mkv' })).toBeUndefined()
    expect(suggest({ rootId: 'root', relativePath: 'Empty/c.mkv' })).toBeUndefined()
  })

  test('files of a deeper show folder are not those of the folder above', () => {
    const { port } = identifiedIn({ root: [file('Anime/Black Lagoon/Season 1/e1.mkv', gangs)] })
    expect(
      seriesSuggestions(port)({ rootId: 'root', relativePath: 'Anime/Black Lagoon Integral.mkv' }),
    ).toBeUndefined()
  })

  test('one read per show folder', () => {
    const { port, reads } = identifiedIn({ root: [file('Show/Season 1/e1.mkv', gangs)] })
    const suggest = seriesSuggestions(port)
    suggest({ rootId: 'root', relativePath: 'Show/Season 1/e2.mkv' })
    suggest({ rootId: 'root', relativePath: 'Show/Season 2/e1.mkv' })
    suggest({ rootId: 'root', relativePath: 'Other/e1.mkv' })
    expect(reads).toEqual([
      { rootId: 'root', folder: 'Show' },
      { rootId: 'root', folder: 'Other' },
    ])
  })
})
