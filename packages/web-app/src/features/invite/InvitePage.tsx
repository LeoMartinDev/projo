import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { Link, useNavigate } from '@tanstack/react-router'
import { type FormEvent, useState } from 'react'
import { useTranslation } from 'react-i18next'

import { profileNameSchema, usernameSchema } from '@projo/shared/api/auth'

import { api, request } from '../../shared/api/client.ts'
import { toApiFailure } from '../../shared/api/failure.ts'
import { currentLocale } from '../../shared/i18n/index.ts'
import { signedIn, signedOut } from '../../shared/session/session.ts'
import { RevealButton, ValidMark } from '../../shared/ui/controls.tsx'
import { TitleCard } from '../../shared/ui/TitleCard.tsx'
import { TitleCardScroll } from '../../shared/ui/TitleCardScroll.tsx'
import { TitleField } from '../../shared/ui/TitleField.tsx'
import { ErrorAlert, FullPageSpinner } from '../../shared/ui/states.tsx'
import { NewPasswordFields, usePasswordPair } from '../setup/NewPasswordFields.tsx'

const InvitationGone = ({ error }: { error: unknown }) => {
  const { t } = useTranslation()
  const code = toApiFailure(error).code
  return (
    <>
      {code === 'auth/invitation_expired' ||
      code === 'auth/invitation_used' ||
      code === 'auth/invitation_invalid' ? (
        <p className="tc__lede">{t('invite.askAgain')}</p>
      ) : (
        <ErrorAlert error={error} />
      )}
      <div className="tc__actions tc__actions--solo">
        <Link to="/login" className="button button--primary button--large tc__submit">
          {t('login.submit')}
        </Link>
      </div>
    </>
  )
}

const InviteForm = ({ token }: { token: string }) => {
  const { t } = useTranslation()
  const queryClient = useQueryClient()
  const navigate = useNavigate()
  const [name, setName] = useState('')
  const [username, setUsername] = useState('')
  const pair = usePasswordPair()
  const [shown, setShown] = useState(false)
  const [usernameLeft, setUsernameLeft] = useState(false)

  const nameValid = profileNameSchema.safeParse(name).success
  const usernameValid = usernameSchema.safeParse(username).success
  const ready = nameValid && usernameValid && pair.ready
  const usernameWrong = usernameLeft && username.length > 0 && !usernameValid

  const accept = useMutation({
    mutationFn: () =>
      request(() =>
        api.invitations[':token'].accept.$post({
          param: { token },
          json: {
            username,
            password: pair.password,
            uiLocale: currentLocale(),
            profile: { name: name.trim() },
          },
        }),
      ),
    onSuccess: async (me) => {
      signedOut(queryClient)
      signedIn(queryClient, me)
      await navigate({ to: '/', replace: true })
    },
  })

  const submit = (event: FormEvent) => {
    event.preventDefault()
    if (ready && !accept.isPending) accept.mutate()
  }

  return (
    <form className="tc__fields" aria-labelledby="invite-title" onSubmit={submit} noValidate>
      <h2 id="invite-title" className="visually-hidden">
        {t('invite.title')}
      </h2>
      {accept.isError ? <ErrorAlert error={accept.error} /> : undefined}
      <TitleCardScroll>
        <TitleField
          id="invite-name"
          label={t('invite.name')}
          trail={nameValid ? <ValidMark label={t('common.valid')} /> : undefined}
        >
          <input
            id="invite-name"
            className="field__input"
            autoComplete="given-name"
            maxLength={32}
            value={name}
            onChange={(event) => setName(event.target.value)}
          />
        </TitleField>
        <TitleField
          id="invite-username"
          label={t('setup.account.username')}
          invalid={usernameWrong}
          trail={usernameValid ? <ValidMark label={t('common.valid')} /> : undefined}
          hint={
            usernameWrong ? (
              <span id="invite-username-rule" className="tc__hint tc__hint--error">
                {t('setup.account.usernameRule')}
              </span>
            ) : undefined
          }
        >
          <input
            id="invite-username"
            className="field__input"
            autoComplete="username"
            autoCapitalize="none"
            spellCheck={false}
            value={username}
            aria-invalid={usernameWrong}
            aria-describedby={usernameWrong ? 'invite-username-rule' : undefined}
            onBlur={() => setUsernameLeft(true)}
            onChange={(event) => setUsername(event.target.value)}
          />
        </TitleField>
        <NewPasswordFields
          id="invite"
          pair={pair}
          shown={shown}
          reveal={<RevealButton shown={shown} onToggle={() => setShown(!shown)} />}
        />
      </TitleCardScroll>
      <div className="tc__actions">
        <button
          type="submit"
          className="button button--primary button--large tc__submit"
          disabled={!ready || accept.isPending}
        >
          {accept.isPending ? <span className="spinner" aria-hidden="true" /> : undefined}
          {t('invite.submit')}
        </button>
      </div>
    </form>
  )
}

export const InvitePage = ({ token }: { token: string }) => {
  const { t } = useTranslation()
  const status = useQuery({
    queryKey: ['invitation', token],
    queryFn: () => request(() => api.invitations[':token'].$get({ param: { token } })),
    retry: false,
    staleTime: Number.POSITIVE_INFINITY,
  })

  const code = status.isError ? toApiFailure(status.error).code : ''
  const title = status.isError
    ? code === 'auth/invitation_expired'
      ? t('invite.expired')
      : code === 'auth/invitation_used'
        ? t('invite.used')
        : code === 'auth/invitation_invalid'
          ? t('invite.invalid')
          : t('common.errorTitle')
    : status.data?.serverName !== undefined
      ? t('invite.displayServer', { name: status.data.serverName })
      : t('invite.display')

  return (
    <TitleCard image="snow-forest" title={title} eyebrow={t('invite.title')} wide scrollable>
      {status.isPending ? (
        <FullPageSpinner />
      ) : status.isError ? (
        <InvitationGone error={status.error} />
      ) : (
        <InviteForm token={token} />
      )}
    </TitleCard>
  )
}
