import { useMutation, useQuery } from '@tanstack/react-query'
import { Link } from '@tanstack/react-router'
import { useState } from 'react'
import { useTranslation } from 'react-i18next'

import type { OAuthAuthorizeQuery, OAuthConsentDto } from '@projo/shared/api/oauth'

import { api, request } from '../../shared/api/client.ts'
import { apiFailure } from '../../shared/api/failure.ts'
import { AlertIcon } from '../../shared/ui/icons.tsx'
import { TitleCard } from '../../shared/ui/TitleCard.tsx'
import { ErrorAlert } from '../../shared/ui/states.tsx'
import { readAuthorizeQuery } from './authorize-query.ts'
import './oauth.css'

const Failed = ({ error }: { error: unknown }) => {
  const { t } = useTranslation()
  return (
    <>
      <ErrorAlert error={error} />
      <div className="tc__actions tc__actions--solo">
        <Link to="/" className="button button--primary button--large tc__submit">
          {t('common.home')}
        </Link>
      </div>
    </>
  )
}

const useDecision = (query: OAuthAuthorizeQuery) =>
  useMutation({
    mutationFn: (decision: 'allow' | 'deny') =>
      request(() => api.oauth.authorize.$post({ json: { ...query, decision } })),
    onSuccess: ({ redirectTo }) => window.location.assign(redirectTo),
  })

const Consent = ({ query, consent }: { query: OAuthAuthorizeQuery; consent: OAuthConsentDto }) => {
  const { t } = useTranslation()
  const decide = useDecision(query)
  const busy = decide.isPending || decide.isSuccess
  const spinner = (decision: 'allow' | 'deny') =>
    decide.isPending && decide.variables === decision ? (
      <span className="spinner" aria-hidden="true" />
    ) : undefined

  return (
    <>
      {consent.canAuthorize ? (
        <div className="tc__fields">
          <dl className="oauth__details">
            <dt>{t('oauth.redirectHost')}</dt>
            <dd className="oauth__host mono">{consent.client.redirectHost}</dd>
            <dt>{t('oauth.profile')}</dt>
            <dd>{consent.profile?.name ?? '—'}</dd>
          </dl>
          {consent.client.loopback ? (
            <p className="alert alert--warning">
              <AlertIcon />
              <span>{t('oauth.loopback')}</span>
            </p>
          ) : undefined}
        </div>
      ) : (
        <ErrorAlert error={apiFailure(403, 'oauth/access_denied', 'access denied')} />
      )}
      {decide.isError ? <ErrorAlert error={decide.error} /> : undefined}
      <div className="tc__actions tc__actions--row oauth__actions">
        {consent.canAuthorize ? (
          <>
            <button
              type="button"
              className="button button--glass button--large"
              disabled={busy}
              onClick={() => decide.mutate('deny')}
            >
              {spinner('deny')}
              {t('common.cancel')}
            </button>
            <button
              type="button"
              className="button button--primary button--large"
              disabled={busy}
              onClick={() => decide.mutate('allow')}
            >
              {spinner('allow')}
              {t('oauth.allow')}
            </button>
          </>
        ) : (
          <button
            type="button"
            className="button button--glass button--large"
            disabled={busy}
            onClick={() => decide.mutate('deny')}
          >
            {spinner('deny')}
            {t('common.back')}
          </button>
        )}
      </div>
    </>
  )
}

export const OAuthAuthorizePage = () => {
  const { t } = useTranslation()
  const [query] = useState(() => readAuthorizeQuery(window.location.search))

  // The consent's title names the client, known only once the query resolves:
  // the loader owns the title card and fills it in.
  return <OAuthScreen query={query} failedTitle={t('oauth.failedTitle')} />
}

const OAuthScreen = ({
  query,
  failedTitle,
}: {
  query: OAuthAuthorizeQuery | undefined
  failedTitle: string
}) => {
  const { t } = useTranslation()
  const consent = useQuery({
    queryKey: ['oauth', 'authorize', query],
    queryFn: () =>
      query === undefined
        ? Promise.reject(apiFailure(400, 'oauth/invalid_request', 'invalid authorization request'))
        : request(() => api.oauth.authorize.$get({ query })),
    staleTime: Number.POSITIVE_INFINITY,
    retry: false,
    enabled: query !== undefined,
  })

  const title =
    query === undefined
      ? failedTitle
      : consent.data === undefined
        ? t('oauth.title', { client: '…' })
        : t('oauth.title', { client: consent.data.client.name })

  return (
    <TitleCard image="night-road" title={title} wide scrollable>
      {query === undefined ? (
        <Failed error={apiFailure(400, 'oauth/invalid_request', 'invalid authorization request')} />
      ) : consent.isError ? (
        <Failed error={consent.error} />
      ) : consent.isPending ? (
        <div className="oauth__skeleton" aria-busy="true">
          <span className="skeleton skeleton--line oauth__skeleton-title" />
          <span className="skeleton skeleton--line" />
          <span className="skeleton skeleton--line" />
        </div>
      ) : (
        <Consent query={query} consent={consent.data} />
      )}
    </TitleCard>
  )
}
