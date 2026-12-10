import { joinPath, showFolderOf, splitPath } from '../naming/index.ts'

/**
 * The show suggested for a file to review (§7.8): the TMDB show the identified episode files of its
 * show folder (same library root) are linked to, when they are all of one show.
 */
export type SuggestedSeries = { tmdbId: number; title: string; year?: number }

/** An identified (`matched`, `manual`) file linked to an episode of a TMDB show. */
export type IdentifiedEpisodeFile = { relativePath: string; series: SuggestedSeries }

export type IdentifiedEpisodes = {
  /** The identified episode files of a root whose path starts with `folder/`; `''`: the whole root. */
  under: (query: { rootId: string; folder: string }) => IdentifiedEpisodeFile[]
}

type FileRef = { rootId: string; relativePath: string }

/**
 * Suggests a show per file, one read per show folder: a list page asks it for each of its groups.
 * Build one per request, so that a suggestion never outlives the identifications it reads.
 */
export const seriesSuggestions = (identified: IdentifiedEpisodes) => {
  const byFolder = new Map<string, SuggestedSeries | undefined>()
  return ({ rootId, relativePath }: FileRef): SuggestedSeries | undefined => {
    const showFolder = showFolderOf(relativePath)
    const key = `${rootId}\u0000${showFolder}`
    if (byFolder.has(key)) return byFolder.get(key)
    // the folder as stored, the file's own first segments (showFolderOf compares NFC names)
    const folder = joinPath(splitPath(relativePath).slice(0, splitPath(showFolder).length))
    const shows = new Map<number, SuggestedSeries>()
    for (const file of identified.under({ rootId, folder })) {
      if (showFolderOf(file.relativePath) === showFolder) shows.set(file.series.tmdbId, file.series)
    }
    const [only] = shows.values()
    const suggestion = shows.size === 1 ? only : undefined
    byFolder.set(key, suggestion)
    return suggestion
  }
}

export type SeriesSuggestions = ReturnType<typeof seriesSuggestions>
