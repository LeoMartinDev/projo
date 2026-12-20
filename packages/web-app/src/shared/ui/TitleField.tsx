import type { ReactNode } from 'react'

import { Field } from './controls.tsx'

/**
 * A labelled field of a title card: the label sits above the glass input (the
 * shared `Field`'s label is visually hidden on a title card, so the visible
 * label is drawn here, tied to the input by `htmlFor`).
 */
export const TitleField = ({
  id,
  label,
  invalid = false,
  trail,
  hint,
  children,
}: {
  id: string
  label: string
  invalid?: boolean
  trail?: ReactNode
  hint?: ReactNode
  children: ReactNode
}) => (
  <div className="tc__field">
    <label className="tc__field-label" htmlFor={id}>
      {label}
    </label>
    <Field id={id} label={label} invalid={invalid} {...(trail === undefined ? {} : { trail })}>
      {children}
    </Field>
    {hint}
  </div>
)
