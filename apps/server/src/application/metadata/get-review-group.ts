import { appError, type AppError, err, ok, type Result } from '@projo/shared'

import {
  awaitsReview,
  type ReviewGroup,
  type ReviewQueue,
  reviewGroupOf,
} from '../../core/source/review-groups.ts'
import {
  type IdentifiedEpisodes,
  type SuggestedSeries,
  seriesSuggestions,
} from '../../core/source/series-suggestion.ts'
import type { SourceListItem, SourceRepository } from '../../core/source/source.ts'

type Deps = {
  reviewQueue: ReviewQueue
  identifiedEpisodes: IdentifiedEpisodes
  sourceRepository: Pick<SourceRepository, 'findById' | 'listByIds'>
}

export type ReviewGroupView = {
  group: ReviewGroup
  files: SourceListItem[]
  /** The show already identified for the other episode files of its show folder (§7.8). */
  suggestedSeries?: SuggestedSeries
}

export type GetReviewGroupError = AppError<'source/not_found' | 'source/not_to_review'>

/** The files of a file's series group (§7.8), first file first, and the show suggested for it. */
export const getReviewGroupFactory =
  ({ reviewQueue, identifiedEpisodes, sourceRepository }: Deps) =>
  ({ sourceId }: { sourceId: string }): Result<ReviewGroupView, GetReviewGroupError> => {
    const source = sourceRepository.findById(sourceId)
    if (source === undefined) {
      return err(appError('source/not_found', 'source not found', { context: { id: sourceId } }))
    }
    const group = awaitsReview(source)
      ? reviewGroupOf(reviewQueue.candidates({ libraryId: source.libraryId }), sourceId)
      : undefined
    if (group === undefined) {
      return err(
        appError('source/not_to_review', 'source is not to review', { context: { id: sourceId } }),
      )
    }
    const suggestedSeries = seriesSuggestions(identifiedEpisodes)(source)
    return ok({
      group,
      files: sourceRepository.listByIds(group.files.map((file) => file.id)),
      ...(suggestedSeries === undefined ? {} : { suggestedSeries }),
    })
  }

export type GetReviewGroup = ReturnType<typeof getReviewGroupFactory>
