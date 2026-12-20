import { useTranslation } from 'react-i18next'
import { Text } from 'react-native'

import { errorKey } from '../../shared/i18n/errors.ts'
import { Button } from '../../shared/ui/Button.tsx'
import { EntryScreen } from '../../shared/ui/EntryScreen.tsx'
import { textStyles } from '../../shared/ui/text.ts'
import { useSession } from './Session.tsx'

export const SessionErrorScreen = () => {
  const { t } = useTranslation()
  const { gate, retry, retrying, signOut, signingOut } = useSession()
  if (gate.kind !== 'error') return undefined

  return (
    <EntryScreen image="neon-street" title={t('common.errorTitle')}>
      <Text style={textStyles.error}>{t(errorKey(gate.error.code))}</Text>
      <Button busy={retrying} label={t('common.retry')} onPress={retry} />
      <Button busy={signingOut} label={t('shell.logout')} onPress={signOut} variant="plain" />
    </EntryScreen>
  )
}
