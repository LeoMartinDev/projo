import { useQuery } from '@tanstack/react-query'
import { Link } from '@tanstack/react-router'
import { type FormEvent, useEffect, useId, useState } from 'react'
import { useTranslation } from 'react-i18next'

import type { SuggestedSeriesDto } from '@projo/shared/api/libraries'
import type { AssignBody, TmdbSearchResult } from '@projo/shared/api/metadata'

import { toApiFailure } from '../../../shared/api/failure.ts'
import { Field } from '../../../shared/ui/controls.tsx'
import { CheckIcon } from '../../../shared/ui/icons.tsx'
import { ErrorAlert } from '../../../shared/ui/states.tsx'
import { Segmented } from '../../../shared/ui/Segmented.tsx'
import { SearchIcon } from '../admin-icons.tsx'
import { tmdbPosterUrl, tmdbSearchQuery } from './queries.ts'
import './identify.css'

export type IdentifyMode = 'movie' | 'episode' | 'series'

export type IdentifyInitial = {
  mode: IdentifyMode
  query: string
  year?: number
  season?: number
  episode?: number
  /** A show to offer first and pick from the start, outside the movie mode (§7.8). */
  suggested?: SuggestedSeriesDto
}

type ResultRow = Pick<
  TmdbSearchResult,
  'tmdbId' | 'title' | 'originalTitle' | 'year' | 'overview' | 'posterPath'
>

const parseYear = (value: string): number | undefined => {
  const year = Number(value)
  return /^\d{4}$/u.test(value.trim()) && year >= 1870 && year <= 2200 ? year : undefined
}

const parseNumber = (value: string): number | undefined =>
  /^\d{1,5}$/u.test(value.trim()) ? Number(value) : undefined

const useDebounced = (value: string, delayMs: number): string => {
  const [debounced, setDebounced] = useState(value)
  useEffect(() => {
    const timer = setTimeout(() => setDebounced(value), delayMs)
    return () => clearTimeout(timer)
  }, [value, delayMs])
  return debounced
}

const Poster = ({ result }: { result: ResultRow }) => {
  const [failed, setFailed] = useState(false)
  return result.posterPath === undefined || failed ? (
    <span className="identify__poster identify__poster--empty" aria-hidden="true">
      {(result.title.trim()[0] ?? '?').toLocaleUpperCase()}
    </span>
  ) : (
    <img
      className="identify__poster"
      src={tmdbPosterUrl(result.posterPath)}
      alt=""
      loading="lazy"
      decoding="async"
      width={46}
      height={69}
      onError={() => setFailed(true)}
    />
  )
}

/** The TMDB titles to pick from, the suggested show (§7.8) first, marked. */
const ResultList = ({
  results,
  selected,
  suggestedId,
  onPick,
}: {
  results: readonly ResultRow[]
  selected: number | undefined
  suggestedId?: number
  onPick: (tmdbId: number) => void
}) => {
  const { t } = useTranslation()
  return (
    <ul className="identify__list" role="radiogroup" aria-label={t('admin.identify.results')}>
      {results.map((result) => (
        <li key={result.tmdbId}>
          <button
            type="button"
            role="radio"
            className="identify__row"
            aria-checked={selected === result.tmdbId}
            onClick={() => onPick(result.tmdbId)}
          >
            <Poster result={result} />
            <span className="identify__text">
              <span className="identify__title">{result.title}</span>
              <span className="identify__meta">
                {result.tmdbId === suggestedId ? (
                  <span className="badge identify__suggested">
                    {t('admin.identify.sameFolder')}
                  </span>
                ) : undefined}
                {[
                  result.year,
                  result.originalTitle !== undefined && result.originalTitle !== result.title
                    ? result.originalTitle
                    : undefined,
                ]
                  .filter((part) => part !== undefined)
                  .join(' · ')}
              </span>
              {result.overview === undefined ? undefined : (
                <span className="identify__overview">{result.overview}</span>
              )}
            </span>
            <span className="identify__check" aria-hidden="true">
              <CheckIcon size={13} stroke={3} />
            </span>
          </button>
        </li>
      ))}
    </ul>
  )
}

export const IdentifyForm = ({
  formId,
  modes,
  initial,
  error,
  onSelect,
  onSubmit,
}: {
  formId: string
  modes: readonly IdentifyMode[]
  initial: IdentifyInitial
  error?: unknown
  onSelect: (picked: boolean) => void
  onSubmit: (body: AssignBody) => void
}) => {
  const { t } = useTranslation()
  const ids = useId()
  const [mode, setMode] = useState<IdentifyMode>(initial.mode)
  const [text, setText] = useState(initial.query)
  const [yearText, setYearText] = useState(initial.year === undefined ? '' : String(initial.year))
  const [seasonText, setSeasonText] = useState(
    initial.season === undefined ? '' : String(initial.season),
  )
  const [episodeText, setEpisodeText] = useState(
    initial.episode === undefined ? '' : String(initial.episode),
  )
  const [selected, setSelectedState] = useState<number | undefined>(
    initial.mode === 'movie' ? undefined : initial.suggested?.tmdbId,
  )
  const setSelected = (tmdbId: number | undefined) => {
    setSelectedState(tmdbId)
    onSelect(tmdbId !== undefined)
  }

  const query = useDebounced(text.trim(), 350)
  const year = parseYear(useDebounced(yearText, 350))
  const searchKind = mode === 'movie' ? 'movie' : 'series'
  const search = useQuery(tmdbSearchQuery(searchKind, query, year))
  const found = search.data?.items ?? []
  const suggested = mode === 'movie' ? undefined : initial.suggested
  // the suggested show first, with what the search found of it (poster, overview)
  const results: ResultRow[] =
    suggested === undefined
      ? found
      : [
          found.find((result) => result.tmdbId === suggested.tmdbId) ?? suggested,
          ...found.filter((result) => result.tmdbId !== suggested.tmdbId),
        ]
  const picked = results.find((result) => result.tmdbId === selected)

  const pickMode = (next: IdentifyMode) => {
    setMode(next)
    setSelected(undefined)
  }

  const submit = (event: FormEvent) => {
    event.preventDefault()
    if (picked === undefined) return
    if (mode === 'movie') return onSubmit({ kind: 'movie', tmdbId: picked.tmdbId })
    if (mode === 'series') return onSubmit({ kind: 'series', tmdbId: picked.tmdbId })
    const seasonNumber = parseNumber(seasonText)
    const episodeNumber = parseNumber(episodeText)
    onSubmit({
      kind: 'episode',
      seriesTmdbId: picked.tmdbId,
      ...(seasonNumber === undefined ? {} : { seasonNumber }),
      ...(episodeNumber === undefined ? {} : { episodeNumber }),
    })
  }

  const keyMissing =
    search.isError && toApiFailure(search.error).code === 'metadata/tmdb_key_missing'

  const searchError = (
    <div className="identify__state identify__state--error">
      <ErrorAlert error={search.error} />
      {keyMissing ? (
        <Link to="/admin/settings/metadata" className="button button--glass button--small">
          {t('admin.identify.openSettings')}
        </Link>
      ) : undefined}
    </div>
  )

  return (
    <form id={formId} className="identify" onSubmit={submit} noValidate>
      {modes.length > 1 ? (
        <Segmented
          className="identify__modes"
          label={t('admin.identify.modeLabel')}
          options={modes.map((value) => ({ value, label: t(`admin.identify.mode.${value}`) }))}
          value={mode}
          onChange={pickMode}
        />
      ) : undefined}

      <div className="identify__search">
        <Field
          id={`${ids}-query`}
          label={
            mode === 'movie' ? t('admin.identify.movieTitle') : t('admin.identify.seriesTitle')
          }
          icon={<SearchIcon size={20} />}
        >
          <input
            id={`${ids}-query`}
            className="field__input"
            type="search"
            value={text}
            maxLength={200}
            autoComplete="off"
            spellCheck={false}
            onChange={(event) => {
              setText(event.target.value)
              setSelected(undefined)
            }}
          />
        </Field>
        <Field id={`${ids}-year`} label={t('admin.identify.year')}>
          <input
            id={`${ids}-year`}
            className="field__input"
            inputMode="numeric"
            maxLength={4}
            value={yearText}
            onChange={(event) => {
              setYearText(event.target.value.replace(/\D/gu, ''))
              setSelected(undefined)
            }}
          />
        </Field>
      </div>

      <div className="identify__results well" aria-busy={search.isFetching}>
        {suggested !== undefined ? (
          <>
            <ResultList
              results={results}
              selected={selected}
              suggestedId={suggested.tmdbId}
              onPick={setSelected}
            />
            {query.length > 0 && search.isError ? searchError : undefined}
          </>
        ) : query.length === 0 ? (
          <p className="identify__state">{t('admin.identify.prompt')}</p>
        ) : search.isError ? (
          searchError
        ) : search.isPending ? (
          <ul className="identify__list" aria-hidden="true">
            {[0, 1, 2, 3].map((index) => (
              <li key={index} className="identify__row identify__row--skeleton">
                <span className="skeleton identify__poster" />
                <span className="skeleton skeleton--line identify__skeleton-text" />
              </li>
            ))}
          </ul>
        ) : results.length === 0 ? (
          <p className="identify__state">{t('admin.identify.noResults')}</p>
        ) : (
          <ResultList results={results} selected={selected} onPick={setSelected} />
        )}
      </div>

      {mode === 'episode' ? (
        <div className="identify__episode">
          <Field id={`${ids}-season`} label={t('admin.identify.season')}>
            <input
              id={`${ids}-season`}
              className="field__input"
              inputMode="numeric"
              maxLength={5}
              value={seasonText}
              onChange={(event) => setSeasonText(event.target.value.replace(/\D/gu, ''))}
            />
          </Field>
          <Field id={`${ids}-episode`} label={t('admin.identify.episode')}>
            <input
              id={`${ids}-episode`}
              className="field__input"
              inputMode="numeric"
              maxLength={5}
              value={episodeText}
              onChange={(event) => setEpisodeText(event.target.value.replace(/\D/gu, ''))}
            />
          </Field>
        </div>
      ) : undefined}

      {error === undefined ? undefined : <ErrorAlert error={error} />}
    </form>
  )
}

export const IdentifySubmit = ({
  formId,
  pending,
  ready,
}: {
  formId: string
  pending: boolean
  ready: boolean
}) => {
  const { t } = useTranslation()
  return (
    <button
      type="submit"
      form={formId}
      className="button button--primary"
      disabled={pending || !ready}
    >
      {pending ? <span className="spinner" aria-hidden="true" /> : undefined}
      {t('admin.identify.assign')}
    </button>
  )
}
