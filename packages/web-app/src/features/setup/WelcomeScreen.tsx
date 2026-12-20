import { useTranslation } from 'react-i18next'

import { TitleCard } from '../../shared/ui/TitleCard.tsx'
import './setup.css'

export const WelcomeScreen = ({
  onStart,
  transitionKey,
}: {
  onStart: () => void
  transitionKey?: string
}) => {
  const { t } = useTranslation()
  return (
    <TitleCard
      image="butte"
      title={t('setup.welcome.title')}
      {...(transitionKey === undefined ? {} : { transitionKey })}
    >
      <div className="tc__actions tc__actions--solo">
        <button
          type="button"
          className="button button--primary button--large tc__submit"
          onClick={onStart}
        >
          {t('setup.welcome.start')}
        </button>
      </div>
    </TitleCard>
  )
}
