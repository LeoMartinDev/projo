import type { FormEvent, ReactNode } from 'react'

import { Field } from '../shared/ui/controls.tsx'
import { TitleCard } from '../shared/ui/TitleCard.tsx'
import '../features/auth/auth.css'

export { Field }

/**
 * The desktop host's screens before the app (§28.3: server address, unreachable, server too old,
 * setup in the browser), drawn in the shared title-card composition like the sign-in page that
 * follows them: the `desert-road` backdrop, the logo, one column. A form when `onSubmit` is given.
 */
export const EntryFrame = ({
  title,
  onSubmit,
  children,
}: {
  title: string
  onSubmit?: (event: FormEvent<HTMLFormElement>) => void
  children: ReactNode
}) => {
  return (
    <TitleCard image="desert-road" title={title} wide scrollable>
      {onSubmit === undefined ? (
        <div className="tc__fields">{children}</div>
      ) : (
        <form className="tc__fields" onSubmit={onSubmit} noValidate>
          {children}
        </form>
      )}
    </TitleCard>
  )
}
