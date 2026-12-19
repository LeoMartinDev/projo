import { useEffect, useState } from 'react'

// The gap today's chrome had between its top and the toast or the skip button
// above it (148px − 106px), kept so neither lands on the title block that now
// sits above the seek bar.
export const chromeGapPx = 42

/**
 * Distance from the bottom of the player to the top of the chrome's content
 * (the title block when there is one, else the seek bar), as
 * `--player-controls-inset` on the player: the captions rise just above it
 * while the controls are shown, and `--player-chrome-bottom` (that plus the
 * gap) is where the toast and the skip button sit. Returned as well: what the
 * engine's own subtitles follow.
 */
export const useControlsInset = (
  player: HTMLElement | undefined,
  bottom: HTMLElement | undefined,
): number | undefined => {
  const [inset, setInset] = useState<number>()
  useEffect(() => {
    if (player === undefined || bottom === undefined) return
    const update = () => {
      // Read on every measure: the title block comes and goes with the item.
      const first = bottom.firstElementChild
      if (!(first instanceof HTMLElement)) return
      const measured = bottom.offsetHeight - first.offsetTop
      setInset(measured)
      player.style.setProperty('--player-controls-inset', `${measured}px`)
      player.style.setProperty('--player-chrome-bottom', `${measured + chromeGapPx}px`)
    }
    update()
    const observer = new ResizeObserver(update)
    observer.observe(bottom)
    return () => {
      observer.disconnect()
      player.style.removeProperty('--player-controls-inset')
      player.style.removeProperty('--player-chrome-bottom')
    }
  }, [player, bottom])
  return inset
}
