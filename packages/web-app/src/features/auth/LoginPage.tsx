import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { useNavigate } from '@tanstack/react-router'
import { type FormEvent, useState } from 'react'
import { useTranslation } from 'react-i18next'

import type { MeResponse } from '@projo/shared/api/auth'

import { api, request } from '../../shared/api/client.ts'
import { demoModeQuery } from '../../shared/demo/DemoBanner.tsx'
import { safeRedirect } from '../../shared/session/safe-redirect.ts'
import {
  claimPairing,
  completeSignIn,
  signedIn,
  signInOptions,
} from '../../shared/session/session.ts'
import { RevealButton } from '../../shared/ui/controls.tsx'
import { TitleCard } from '../../shared/ui/TitleCard.tsx'
import { TitleField } from '../../shared/ui/TitleField.tsx'
import { ErrorAlert } from '../../shared/ui/states.tsx'
import { type HostSession, useHost } from '../../host.ts'
import { normalizePairingCode } from './pairing-code.ts'

type TokenSession = Extract<HostSession, { kind: 'token' }>

const useSignedIn = (redirectTo: string | undefined) => {
  const queryClient = useQueryClient()
  const navigate = useNavigate()
  return async (me: MeResponse) => {
    signedIn(queryClient, me)
    await navigate({ href: safeRedirect(redirectTo), replace: true })
  }
}

/**
 * "Try the demo" (§30.3): one click opens a session on the demo account, in the browser only (a
 * token host signs in with its own credentials). Shown when the server says demo mode is on.
 */
const DemoButton = ({ redirectTo }: { redirectTo: string | undefined }) => {
  const { t } = useTranslation()
  const onSignedIn = useSignedIn(redirectTo)
  const enter = useMutation({
    mutationFn: () => request(() => api.auth.demo.$post()),
    onSuccess: onSignedIn,
  })
  return (
    <div className="tc__demo">
      {enter.isError ? <ErrorAlert error={enter.error} /> : undefined}
      <button
        type="button"
        className="button button--primary button--large tc__submit"
        disabled={enter.isPending}
        onClick={() => enter.mutate()}
      >
        {enter.isPending ? <span className="spinner" aria-hidden="true" /> : undefined}
        {t('demo.try')}
      </button>
    </div>
  )
}

const PasswordForm = ({
  session,
  redirectTo,
  onUseCode,
}: {
  session: HostSession
  redirectTo: string | undefined
  onUseCode: (() => void) | undefined
}) => {
  const { t } = useTranslation()
  const [username, setUsername] = useState('')
  const [password, setPassword] = useState('')
  const [shown, setShown] = useState(false)
  const onSignedIn = useSignedIn(redirectTo)

  const login = useMutation({
    mutationFn: async () =>
      completeSignIn(
        session,
        await request(() =>
          api.auth.login.$post({ json: { username, password, ...signInOptions(session) } }),
        ),
      ),
    onSuccess: onSignedIn,
  })

  const submit = (event: FormEvent) => {
    event.preventDefault()
    if (!login.isPending) login.mutate()
  }

  return (
    <form className="tc__fields" onSubmit={submit} noValidate>
      {login.isError ? <ErrorAlert error={login.error} /> : undefined}
      <TitleField id="login-username" label={t('login.username')}>
        <input
          id="login-username"
          className="field__input"
          name="username"
          autoComplete="username"
          autoCapitalize="none"
          spellCheck={false}
          required
          value={username}
          onChange={(event) => setUsername(event.target.value)}
        />
      </TitleField>
      <TitleField
        id="login-password"
        label={t('login.password')}
        trail={<RevealButton shown={shown} onToggle={() => setShown(!shown)} />}
      >
        <input
          id="login-password"
          className="field__input"
          type={shown ? 'text' : 'password'}
          name="password"
          autoComplete="current-password"
          required
          value={password}
          onChange={(event) => setPassword(event.target.value)}
        />
      </TitleField>
      <div className="tc__actions">
        <button
          type="submit"
          className="button button--primary button--large tc__submit"
          disabled={login.isPending || username.length === 0 || password.length === 0}
        >
          {login.isPending ? <span className="spinner" aria-hidden="true" /> : undefined}
          {t('login.submit')}
        </button>
        {onUseCode === undefined ? undefined : (
          <button type="button" className="tc__link" onClick={onUseCode}>
            {t('login.useCode')}
          </button>
        )}
      </div>
    </form>
  )
}

/** Sign-in with a pairing code from Account → Connect a device (token hosts only, §28.3). */
const CodeForm = ({
  session,
  redirectTo,
  onUseCredentials,
}: {
  session: TokenSession
  redirectTo: string | undefined
  onUseCredentials: () => void
}) => {
  const { t } = useTranslation()
  const [code, setCode] = useState('')
  const onSignedIn = useSignedIn(redirectTo)
  const normalized = normalizePairingCode(code)

  const claim = useMutation({
    mutationFn: () => claimPairing(session, normalized),
    onSuccess: onSignedIn,
  })

  const submit = (event: FormEvent) => {
    event.preventDefault()
    if (!claim.isPending && normalized !== '') claim.mutate()
  }

  return (
    <form className="tc__fields" onSubmit={submit} noValidate>
      {claim.isError ? <ErrorAlert error={claim.error} /> : undefined}
      <TitleField id="login-code" label={t('login.code')}>
        <input
          id="login-code"
          className="field__input"
          name="code"
          autoComplete="one-time-code"
          autoCapitalize="characters"
          spellCheck={false}
          required
          value={code}
          onChange={(event) => setCode(event.target.value)}
        />
      </TitleField>
      <div className="tc__actions">
        <button
          type="submit"
          className="button button--primary button--large tc__submit"
          disabled={claim.isPending || normalized === ''}
        >
          {claim.isPending ? <span className="spinner" aria-hidden="true" /> : undefined}
          {t('login.codeSubmit')}
        </button>
        <button type="button" className="tc__link" onClick={onUseCredentials}>
          {t('login.useCredentials')}
        </button>
      </div>
    </form>
  )
}

export const LoginPage = ({ redirectTo }: { redirectTo?: string }) => {
  const { t } = useTranslation()
  const { session } = useHost()
  const [withCode, setWithCode] = useState(false)
  // The one click is for the browser: a token host (the desktop app) signs in with credentials.
  const demo = useQuery(demoModeQuery)
  const demoOffered = session.kind === 'cookie' && demo.data === true

  return (
    <TitleCard image="night-road" title={withCode ? t('login.codeTitle') : t('login.title')}>
      {demoOffered ? <DemoButton redirectTo={redirectTo} /> : undefined}
      {session.kind === 'token' && withCode ? (
        <CodeForm
          session={session}
          redirectTo={redirectTo}
          onUseCredentials={() => setWithCode(false)}
        />
      ) : (
        <PasswordForm
          session={session}
          redirectTo={redirectTo}
          onUseCode={session.kind === 'token' ? () => setWithCode(true) : undefined}
        />
      )}
    </TitleCard>
  )
}
