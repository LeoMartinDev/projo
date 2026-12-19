import type { ReactNode } from 'react'
import { useId } from 'react'
import { useTranslation } from 'react-i18next'

import {
  clampDelay,
  type SubtitleSize,
  subtitleDelayStepMs,
  subtitleSizes,
} from '@projo/player/core/subtitles'

import {
  CheckIcon,
  ChevronLeftIcon,
  ChevronRightIcon,
  CloseIcon,
  MinusIcon,
  PlusIcon,
  ResetIcon,
} from './player-icons.tsx'

/**
 * The parts every player menu is made of (§10.7): one header, one row, one
 * separator, one control. A 4px grid, rows of 40px (one line) or 52px (two
 * lines), the text 12px from the edge, the check mark as the only selected sign.
 */

/** A menu's header: its title, a back chevron on a sub-menu, a close button. */
export const MenuHeader = ({
  title,
  onBack,
  onClose,
}: {
  title: string
  onBack?: (() => void) | undefined
  onClose: () => void
}) => {
  const { t } = useTranslation()
  return (
    <header className="p-menu-head">
      {onBack === undefined ? undefined : (
        <button
          type="button"
          className="p-menu-head__back"
          aria-label={t('player.menu.backTo', { title })}
          onClick={onBack}
        >
          <ChevronLeftIcon size={20} />
        </button>
      )}
      <h2 className="p-menu-head__title">{title}</h2>
      <button
        type="button"
        className="p-menu-head__close"
        aria-label={t('common.close')}
        onClick={onClose}
      >
        <CloseIcon size={16} />
      </button>
    </header>
  )
}

/** A column's label: 11px, capitals, 12px from the edge like a row's text. */
export const MenuSection = ({ title }: { title: string }) => (
  <h3 className="p-menu-section">{title}</h3>
)

/** A full-bleed hairline, 8px above and below. */
export const MenuSeparator = () => <div className="p-menu-sep" role="separator" />

/**
 * A selectable row: one or two lines. The check mark is its only selected
 * sign; `tabStop` is the group's one tab stop (menu-focus.ts).
 */
export const MenuOption = ({
  checked,
  tabStop = checked,
  disabled = false,
  label,
  detail,
  onSelect,
}: {
  checked: boolean
  tabStop?: boolean | undefined
  disabled?: boolean
  label: string
  detail?: string | undefined
  onSelect: () => void
}) => (
  <button
    type="button"
    role="radio"
    className={`p-menu-row${detail === undefined ? '' : ' p-menu-row--two'}`}
    aria-checked={checked}
    aria-disabled={disabled}
    tabIndex={tabStop ? 0 : -1}
    onClick={() => {
      if (!disabled && !checked) onSelect()
    }}
  >
    <span className="p-menu-row__main">
      <span className="p-menu-row__label">{label}</span>
      {detail === undefined ? undefined : <span className="p-menu-row__detail">{detail}</span>}
    </span>
    <span className="p-menu-row__check" aria-hidden="true">
      {checked ? <CheckIcon size={18} /> : undefined}
    </span>
  </button>
)

/** A row opening a sub-menu: its label, the current value, a chevron. */
export const MenuLink = ({
  opens,
  label,
  value,
  onOpen,
}: {
  opens: string
  label: string
  value: string
  onOpen: () => void
}) => (
  <button type="button" className="p-menu-row" data-opens={opens} onClick={onOpen}>
    <span className="p-menu-row__main">
      <span className="p-menu-row__label">{label}</span>
    </span>
    <span className="p-menu-row__value">
      {value}
      <ChevronRightIcon size={16} />
    </span>
  </button>
)

/** A row acting at once: its label, a trailing icon. */
export const MenuAction = ({
  label,
  icon,
  onAct,
}: {
  label: string
  icon: ReactNode
  onAct: () => void
}) => (
  <button type="button" className="p-menu-row" onClick={onAct}>
    <span className="p-menu-row__main">
      <span className="p-menu-row__label">{label}</span>
    </span>
    <span className="p-menu-row__trail" aria-hidden="true">
      {icon}
    </span>
  </button>
)

/** A row holding a switch: its label on the left, a 36×20 switch on the right. */
export const MenuSwitch = ({
  label,
  checked,
  onChange,
}: {
  label: string
  checked: boolean
  onChange: (value: boolean) => void
}) => {
  const id = useId()
  return (
    <div className="p-menu-row">
      <span id={id} className="p-menu-row__main">
        <span className="p-menu-row__label">{label}</span>
      </span>
      <button
        type="button"
        role="switch"
        className="p-menu-switch"
        aria-checked={checked}
        aria-labelledby={id}
        onClick={() => onChange(!checked)}
      >
        <span className="p-menu-switch__knob" aria-hidden="true" />
      </button>
    </div>
  )
}

/** Four `Aa` of increasing size; the selected one is solid white. */
export const TextSizeControl = ({
  size,
  disabled,
  onSize,
}: {
  size: SubtitleSize
  disabled: boolean
  onSize: (size: SubtitleSize) => void
}) => {
  const { t } = useTranslation()
  return (
    <div className="p-menu-seg" role="radiogroup" aria-label={t('player.menu.size')}>
      {subtitleSizes.map((name, index) => (
        <button
          key={name}
          type="button"
          role="radio"
          className={`p-menu-seg__item p-menu-seg__item--${index + 1}`}
          aria-checked={size === name}
          aria-label={t(`player.menu.sizes.${name}`)}
          title={t(`player.menu.sizes.${name}`)}
          tabIndex={size === name ? 0 : -1}
          disabled={disabled}
          onClick={() => onSize(name)}
        >
          Aa
        </button>
      ))}
    </div>
  )
}

/**
 * The subtitle timing: a reset button of its own (so the value stays centred
 * between − and +) and the stepper pill.
 */
export const DelayStepper = ({
  delayMs,
  valueText,
  disabled,
  onShift,
}: {
  delayMs: number
  valueText: string
  disabled: boolean
  onShift: (stepMs: number) => void
}) => {
  const { t } = useTranslation()
  return (
    <span className="p-menu-stepper-wrap">
      <button
        type="button"
        className="p-menu-reset"
        aria-label={t('player.menu.delayReset')}
        disabled={disabled || delayMs === 0}
        onClick={() => onShift(0)}
      >
        <ResetIcon size={16} />
      </button>
      <span className="p-menu-stepper">
        <button
          type="button"
          className="p-menu-stepper__button"
          aria-label={t('player.menu.delayStepEarlier')}
          disabled={disabled}
          onClick={() => onShift(-subtitleDelayStepMs)}
        >
          <MinusIcon size={16} />
        </button>
        <output className="p-menu-stepper__value">{valueText}</output>
        <button
          type="button"
          className="p-menu-stepper__button"
          aria-label={t('player.menu.delayStepLater')}
          disabled={disabled}
          onClick={() => onShift(subtitleDelayStepMs)}
        >
          <PlusIcon size={16} />
        </button>
      </span>
    </span>
  )
}

/** The delay after a step of `stepMs` (0: back to none). */
export const shiftedDelay = (delayMs: number, stepMs: number) =>
  stepMs === 0 ? 0 : clampDelay(delayMs + stepMs)
