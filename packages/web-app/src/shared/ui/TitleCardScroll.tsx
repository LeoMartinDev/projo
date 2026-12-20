import type { ReactNode } from 'react'

import { useScrollOverflow } from './use-scroll-overflow.ts'

/**
 * The scrolling region of a long title card: only the fields scroll, with a
 * thin native scrollbar. The 16px bottom fade shows only while content remains
 * below the fold, so it never hides a focused field or the form's end.
 */
export const TitleCardScroll = ({ children }: { children: ReactNode }) => {
  const { ref, more } = useScrollOverflow<HTMLDivElement>()
  return (
    <div ref={ref} className="tc__scroll" data-more={more ? 'true' : undefined}>
      {children}
    </div>
  )
}
