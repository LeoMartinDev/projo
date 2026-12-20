import { useTranslation } from 'react-i18next'

import { TitleCard } from '../../shared/ui/TitleCard.tsx'

export const PairPage = () => {
  const { t } = useTranslation()
  return (
    <TitleCard image="snow-forest" title={t('pair.title')}>
      <p className="tc__lede">{t('pair.body')}</p>
    </TitleCard>
  )
}
