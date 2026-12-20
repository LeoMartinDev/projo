import { describe, expect, test } from 'bun:test'

import { hasMoreBelow } from './scroll-overflow.ts'

describe('hasMoreBelow', () => {
  test('content below the fold', () => {
    expect(hasMoreBelow(1000, 0, 400)).toBe(true)
    expect(hasMoreBelow(1000, 200, 400)).toBe(true)
  })

  test('scrolled to the end: no fade over the last field', () => {
    expect(hasMoreBelow(1000, 600, 400)).toBe(false)
    expect(hasMoreBelow(1000, 700, 400)).toBe(false)
  })

  test('everything fits: no fade', () => {
    expect(hasMoreBelow(400, 0, 400)).toBe(false)
    expect(hasMoreBelow(300, 0, 400)).toBe(false)
  })

  test('a pixel of slack: sub-pixel layouts do not flicker', () => {
    expect(hasMoreBelow(1000, 599, 400)).toBe(false)
    expect(hasMoreBelow(1000, 598.5, 400)).toBe(true)
  })
})
