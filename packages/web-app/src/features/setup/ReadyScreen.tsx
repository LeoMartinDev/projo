import { useQuery } from '@tanstack/react-query'
import { Link } from '@tanstack/react-router'
import { useEffect, useEffectEvent } from 'react'
import { useTranslation } from 'react-i18next'

import { TitleCard } from '../../shared/ui/TitleCard.tsx'
import { CheckIcon } from '../../shared/ui/icons.tsx'
import {
  AnalysisCount,
  AnalysisDetail,
  AnalysisMeter,
  hasAnalysisInProgress,
  libraryState,
  LibraryStatus,
} from '../admin/library-status.tsx'
import { useLiveScans } from '../admin/live-scans.ts'
import { libraryQuery } from '../admin/queries.ts'
import type { CreatedLibrary } from './LibraryStep.tsx'
import './setup.css'

const FirstScan = ({ library }: { library: CreatedLibrary }) => {
  const { t } = useTranslation()
  const details = useQuery(libraryQuery(library.id))
  const { scans, markQueued } = useLiveScans({
    analyzing: details.data !== undefined && hasAnalysisInProgress(details.data),
  })

  const showQueued = useEffectEvent(() => markQueued(library.id, library.requestedAt))
  useEffect(() => showQueued(), [library.id])

  if (details.data === undefined) return undefined
  const state = libraryState(details.data, scans.get(library.id))
  if (state.kind !== 'analyzing' && state.kind !== 'ok')
    return (
      <section className="tc__scan" aria-label={t('setup.ready.scan')}>
        <LibraryStatus state={state} />
      </section>
    )

  const label = t('setup.ready.scan')
  return (
    <section className="tc__scan" aria-label={label}>
      <div className="tc__scan-head">
        <span className="tc__scan-task">
          {state.kind === 'ok' ? <CheckIcon size={16} stroke={2.4} /> : undefined}
          {label}
        </span>
        <span className="tc__scan-status" role="status">
          {state.kind === 'ok' ? t('setup.ready.done') : <AnalysisCount state={state} />}
        </span>
      </div>
      {state.kind === 'ok' ? (
        <span className="lib-status__progress tc__scan-meter">
          <progress className="bar" value={100} max={100} aria-label={label} />
        </span>
      ) : (
        <AnalysisMeter state={state} label={label} withCount={false} className="tc__scan-meter" />
      )}
      <AnalysisDetail state={state} />
    </section>
  )
}

export const ReadyScreen = ({
  name,
  library,
  transitionKey,
}: {
  name: string
  library?: CreatedLibrary
  transitionKey?: string
}) => {
  const { t } = useTranslation()
  return (
    <TitleCard
      image="neon-street"
      title={t('setup.ready.title', { name })}
      {...(transitionKey === undefined ? {} : { transitionKey })}
    >
      {library === undefined ? undefined : <FirstScan library={library} />}
      <div className="tc__actions">
        <Link to="/" className="button button--primary button--large tc__submit">
          {t('setup.ready.open')}
        </Link>
        <Link to="/admin/libraries" className="tc__link">
          {t('setup.ready.admin')}
        </Link>
      </div>
    </TitleCard>
  )
}
