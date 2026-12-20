import { type ReactNode, useState } from 'react'
import { useTranslation } from 'react-i18next'

import { passwordSchema } from '@projo/shared/api/auth'

import { ValidMark } from '../../shared/ui/controls.tsx'
import { TitleField } from '../../shared/ui/TitleField.tsx'
import { passwordScore } from './password-strength.ts'

const strengthKeys = ['empty', 'weak', 'fair', 'good', 'strong'] as const

export const usePasswordPair = () => {
  const [password, setPassword] = useState('')
  const [confirmation, setConfirmation] = useState('')
  const valid = passwordSchema.safeParse(password).success
  const matches = confirmation.length > 0 && confirmation === password
  const mismatch = !matches && confirmation.length > 0 && confirmation.length >= password.length
  return {
    password,
    setPassword,
    confirmation,
    setConfirmation,
    valid,
    matches,
    mismatch,
    ready: valid && matches,
    clear: () => {
      setPassword('')
      setConfirmation('')
    },
  }
}

export type PasswordPair = ReturnType<typeof usePasswordPair>

export const NewPasswordFields = ({
  id,
  pair,
  shown,
  reveal,
  labels,
}: {
  id: string
  pair: PasswordPair
  shown: boolean
  reveal?: ReactNode
  labels?: { password: string; confirmation: string }
}) => {
  const { t } = useTranslation()
  const score = passwordScore(pair.password)
  const type = shown ? 'text' : 'password'
  return (
    <>
      <TitleField
        id={`${id}-password`}
        label={labels?.password ?? t('setup.account.password')}
        {...(reveal === undefined ? {} : { trail: reveal })}
        hint={
          <span id={`${id}-password-strength`} className="tc__hint" aria-live="polite">
            {t('setup.account.strength')}{' '}
            <strong>{t(`setup.strength.${strengthKeys[score]}`)}</strong>
            {pair.valid ? undefined : ` · ${t('setup.account.passwordRule')}`}
          </span>
        }
      >
        <input
          id={`${id}-password`}
          className="field__input"
          type={type}
          autoComplete="new-password"
          value={pair.password}
          aria-describedby={`${id}-password-strength`}
          onChange={(event) => pair.setPassword(event.target.value)}
        />
      </TitleField>
      <div className="tc__meter" aria-hidden="true">
        <span className="tc__meter-bars">
          {[1, 2, 3, 4].map((level) => (
            <span key={level} className="tc__meter-bar" data-on={score >= level} />
          ))}
        </span>
      </div>

      <TitleField
        id={`${id}-confirmation`}
        label={labels?.confirmation ?? t('setup.account.confirmation')}
        invalid={pair.mismatch}
        trail={pair.matches ? <ValidMark label={t('setup.account.matches')} /> : undefined}
        hint={
          pair.mismatch ? (
            <span className="tc__hint tc__hint--error">{t('setup.account.mismatch')}</span>
          ) : undefined
        }
      >
        <input
          id={`${id}-confirmation`}
          className="field__input"
          type={type}
          autoComplete="new-password"
          value={pair.confirmation}
          aria-invalid={pair.mismatch}
          onChange={(event) => pair.setConfirmation(event.target.value)}
        />
      </TitleField>
    </>
  )
}
