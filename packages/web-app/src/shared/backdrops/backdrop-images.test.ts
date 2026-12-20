import { expect, test } from 'bun:test'

import { backdropCredits, backdropImages } from './backdrop-images.ts'

test('every backdrop has one complete attribution', () => {
  expect(new Set(backdropImages).size).toBe(backdropImages.length)
  expect(Object.keys(backdropCredits).sort()).toEqual([...backdropImages].sort())
  for (const image of backdropImages) {
    const credit = backdropCredits[image]
    expect(credit.author.length).toBeGreaterThan(0)
    expect(credit.license.length).toBeGreaterThan(0)
    expect(credit.source.startsWith('https://commons.wikimedia.org/')).toBe(true)
  }
})
