import type { ReactNode } from 'react'
import { useTranslation } from 'react-i18next'

import { TitleCard, type TitleCardStep } from '../../shared/ui/TitleCard.tsx'
import './setup.css'

export const setupSteps = ['account', 'library'] as const
export type SetupStep = (typeof setupSteps)[number]

export const stepIndicator = (step: SetupStep, label: string): TitleCardStep => {
  const index = setupSteps.indexOf(step)
  return {
    bars: setupSteps.map((_, position) => position <= index),
    label,
  }
}

/**
 * A step of the setup wizard, in the shared title-card composition: the photo,
 * the labelled step indicator, and one column — the display title, the eyebrow
 * and the step's content. `transitionKey` replays the entrance on a change.
 */
export const StepScreen = ({
  step,
  image,
  title,
  eyebrow,
  children,
  transitionKey,
  scrollable = false,
}: {
  step: SetupStep
  image: 'mountain-hut' | 'storm-coast'
  title: string
  eyebrow: string
  children: ReactNode
  transitionKey?: string
  scrollable?: boolean
}) => {
  const { t } = useTranslation()
  const index = setupSteps.indexOf(step)
  return (
    <TitleCard
      image={image}
      title={title}
      eyebrow={eyebrow}
      step={stepIndicator(
        step,
        t('setup.stepOf', {
          step: index + 1,
          total: setupSteps.length,
          name: t(`setup.steps.${step}`),
        }),
      )}
      wide
      scrollable={scrollable}
      {...(transitionKey === undefined ? {} : { transitionKey })}
    >
      {children}
    </TitleCard>
  )
}
