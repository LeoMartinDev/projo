import { useTranslation } from 'react-i18next'

import { Backdrop } from '../../shared/backdrops/Backdrop.tsx'
import { Logo } from '../shell/Logo.tsx'
import '../setup/setup.css'
import './pair.css'

export const PairPage = () => {
  const { t } = useTranslation()
  return (
    <div className="onb">
      <Backdrop image="snow-forest" shade="split" />
      <header className="onb__header" data-window-top>
        <span className="rise">
          <Logo />
        </span>
      </header>
      <main className="onb__main onb__main--center">
        <h1 className="onb__hero onb__hero--center rise r1">{t('pair.title')}</h1>
        <p className="pair__text rise r2">{t('pair.body')}</p>
      </main>
    </div>
  )
}
