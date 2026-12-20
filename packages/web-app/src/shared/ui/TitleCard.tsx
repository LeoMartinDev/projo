import type { ReactNode } from 'react'

import { Logo } from '../../features/shell/Logo.tsx'
import { BackdropCredits } from '../backdrops/BackdropCredits.tsx'
import type { BackdropImage } from '../backdrops/backdrop-images.ts'
import '../backdrops/backdrops.css'
import './title-card.css'

export type TitleCardStep = {
  bars: readonly boolean[]
  label: string
}

/**
 * The cinematic "title card" composition shared by every entry screen (§3, §14,
 * §27, §28): the existing photo under a local veil, the logo, an optional step
 * indicator, and one centred column — no card — holding the title, the fields
 * and the actions. The photo credit sits at the bottom, small and legible.
 *
 * `transitionKey` replays the entrance (photo settle, staggered content) when
 * it changes, which is how the setup wizard moves between its steps.
 */
export const TitleCard = ({
  image,
  title,
  eyebrow,
  step,
  children,
  transitionKey,
  wide = false,
  scrollable = false,
}: {
  image: BackdropImage
  title: string
  eyebrow?: string
  step?: TitleCardStep
  children: ReactNode
  transitionKey?: string
  wide?: boolean
  scrollable?: boolean
}) => {
  return (
    <div className="tc" key={transitionKey}>
      <div className="tc__backdrop" aria-hidden="true">
        <div className={`tc__image backdrop__image--${image}`} />
        <div className="tc__veil" />
      </div>
      <header className="tc__header" data-window-top>
        <Logo />
        {step === undefined ? undefined : (
          <div className="tc__step">
            <div className="tc__step-bars" aria-hidden="true">
              {step.bars.map((on, index) => (
                <span key={index} className="tc__step-bar" data-on={on} />
              ))}
            </div>
            <span className="tc__step-label">{step.label}</span>
          </div>
        )}
      </header>
      <main
        className={`tc__main${wide ? ' tc__main--wide' : ''}${scrollable ? ' tc__main--scroll' : ''}`}
      >
        <div className="tc__column">
          <h1 className="tc__title">{title}</h1>
          {eyebrow === undefined ? undefined : <span className="tc__eyebrow">{eyebrow}</span>}
          {children}
        </div>
      </main>
      <BackdropCredits images={[image]} align="center" />
    </div>
  )
}
