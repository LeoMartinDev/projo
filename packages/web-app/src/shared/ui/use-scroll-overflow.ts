import { useCallback, useEffect, useState } from 'react'

import { hasMoreBelow } from './scroll-overflow.ts'
import { useElement } from './use-element.ts'

/**
 * Tracks whether a scrollable region still has content below the fold, to draw
 * the 16px bottom fade only then (never over the last field or the form's end).
 * Re-checks on scroll, on resize and when the content changes. The first check
 * runs in a layout effect (before paint), the next ones on scroll and resize.
 */
export const useScrollOverflow = <T extends HTMLElement>() => {
  const [element, ref] = useElement<T>()
  const [more, setMore] = useState(false)

  const check = useCallback(() => {
    if (element === undefined) return
    setMore(hasMoreBelow(element.scrollHeight, element.scrollTop, element.clientHeight))
  }, [element])

  useEffect(() => {
    if (element === undefined) return undefined
    // The first measure happens before paint, with the layout still settled.
    const frame = requestAnimationFrame(check)
    element.addEventListener('scroll', check, { passive: true })
    const observer = new ResizeObserver(check)
    observer.observe(element)
    for (const child of element.children) observer.observe(child)
    return () => {
      cancelAnimationFrame(frame)
      element.removeEventListener('scroll', check)
      observer.disconnect()
    }
  }, [element, check])

  return { ref, more }
}
