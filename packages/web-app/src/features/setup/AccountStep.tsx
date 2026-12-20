import { useMutation } from '@tanstack/react-query'
import { type FormEvent, useState } from 'react'
import { useTranslation } from 'react-i18next'

import type { MeResponse } from '@projo/shared/api/auth'
import { profileNameSchema, usernameSchema } from '@projo/shared/api/auth'

import { api, request } from '../../shared/api/client.ts'
import { currentLocale } from '../../shared/i18n/index.ts'
import { RevealButton, ValidMark } from '../../shared/ui/controls.tsx'
import { TitleField } from '../../shared/ui/TitleField.tsx'
import { ErrorAlert } from '../../shared/ui/states.tsx'
import { NewPasswordFields, usePasswordPair } from './NewPasswordFields.tsx'
import { StepScreen } from './SetupLayout.tsx'

export const AccountStep = ({
  onBack,
  onDone,
  transitionKey,
}: {
  onBack: () => void
  onDone: (me: MeResponse) => void
  transitionKey?: string
}) => {
  const { t } = useTranslation()
  const [name, setName] = useState('')
  const [username, setUsername] = useState('')
  const pair = usePasswordPair()
  const [shown, setShown] = useState(false)
  const [usernameLeft, setUsernameLeft] = useState(false)

  const nameValid = name.trim().length === 0 || profileNameSchema.safeParse(name).success
  const usernameValid = usernameSchema.safeParse(username).success
  const ready = nameValid && usernameValid && pair.ready
  const usernameWrong = usernameLeft && username.length > 0 && !usernameValid

  const setup = useMutation({
    mutationFn: () => {
      const uiLocale = currentLocale()
      return request(() =>
        api.setup.$post({
          json: {
            username,
            password: pair.password,
            uiLocale,
            metadataLanguage: uiLocale === 'fr' ? 'fr-FR' : 'en-US',
            profile: name.trim().length === 0 ? {} : { name: name.trim() },
          },
        }),
      )
    },
    onSuccess: onDone,
  })

  const submit = (event: FormEvent) => {
    event.preventDefault()
    if (ready && !setup.isPending) setup.mutate()
  }

  return (
    <StepScreen
      step="account"
      image="mountain-hut"
      title={t('setup.account.display')}
      eyebrow={t('setup.account.title')}
      {...(transitionKey === undefined ? {} : { transitionKey })}
    >
      <form
        className="tc__fields"
        aria-labelledby="setup-account-title"
        onSubmit={submit}
        noValidate
      >
        <h2 id="setup-account-title" className="visually-hidden">
          {t('setup.account.title')}
        </h2>
        {setup.isError ? <ErrorAlert error={setup.error} /> : undefined}

        <div className="tc__pair">
          <TitleField id="setup-name" label={t('setup.account.name')} invalid={!nameValid}>
            <input
              id="setup-name"
              className="field__input"
              autoComplete="given-name"
              maxLength={32}
              value={name}
              onChange={(event) => setName(event.target.value)}
            />
          </TitleField>
          <TitleField
            id="setup-username"
            label={t('setup.account.username')}
            invalid={usernameWrong}
            trail={usernameValid ? <ValidMark label={t('common.valid')} /> : undefined}
            hint={
              usernameWrong ? (
                <span id="setup-username-rule" className="tc__hint tc__hint--error">
                  {t('setup.account.usernameRule')}
                </span>
              ) : undefined
            }
          >
            <input
              id="setup-username"
              className="field__input"
              autoComplete="username"
              autoCapitalize="none"
              spellCheck={false}
              value={username}
              aria-invalid={usernameWrong}
              aria-describedby={usernameWrong ? 'setup-username-rule' : undefined}
              onBlur={() => setUsernameLeft(true)}
              onChange={(event) => setUsername(event.target.value)}
            />
          </TitleField>
        </div>

        <NewPasswordFields
          id="setup"
          pair={pair}
          shown={shown}
          reveal={<RevealButton shown={shown} onToggle={() => setShown(!shown)} />}
        />

        <div className="tc__actions">
          <button
            type="submit"
            className="button button--primary button--large tc__submit"
            disabled={!ready || setup.isPending}
          >
            {setup.isPending ? <span className="spinner" aria-hidden="true" /> : undefined}
            {t('common.continue')}
          </button>
          <button type="button" className="tc__link" onClick={onBack}>
            {t('common.back')}
          </button>
        </div>
      </form>
    </StepScreen>
  )
}
