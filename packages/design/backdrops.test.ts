import { expect, test } from 'bun:test'

import { join } from 'node:path'
import { fileURLToPath } from 'node:url'

const directory = fileURLToPath(new URL('./backdrops/', import.meta.url))
const names = [
  'night-road',
  'desert-road',
  'butte',
  'mountain-hut',
  'storm-coast',
  'snow-forest',
  'neon-street',
] as const

for (const name of names)
  test(`${name}.webp is a 1600×900 image within the size budget`, async () => {
    const path = join(directory, `${name}.webp`)
    const file = Bun.file(path)
    expect(await file.exists()).toBe(true)
    expect(file.size).toBeLessThanOrEqual(250_000)
    expect(await new Bun.Image(path).metadata()).toMatchObject({
      width: 1600,
      height: 900,
      format: 'webp',
    })
  })

test('CREDITS.md documents every backdrop and the share-alike license boundary', async () => {
  const credits = await Bun.file(join(directory, 'CREDITS.md')).text()
  for (const name of names) expect(credits).toContain(`\`${name}.webp\``)
  expect(credits).toContain('cropped and resized')
  expect(credits).toContain('distinct from the projo code license')
})
