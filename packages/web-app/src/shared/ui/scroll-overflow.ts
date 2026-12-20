/**
 * Whether a scrollable region still has content below the fold, with a pixel of
 * slack so sub-pixel layouts do not flicker the fade. Pure: tested on its own.
 */
export const hasMoreBelow = (scrollHeight: number, scrollTop: number, clientHeight: number) =>
  scrollHeight - scrollTop - clientHeight > 1
