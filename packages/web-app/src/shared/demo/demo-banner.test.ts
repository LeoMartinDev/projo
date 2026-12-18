import { expect, test } from 'bun:test'

import { bindFakeHost } from '../host/fake-host.ts'
import { demoModeQuery } from './DemoBanner.tsx'

const health = { status: 'ok', version: '1.34.0', runtime: '1.0.0' }

/** What the query answers against a server replying `body` with `status`. */
const readDemo = (body: unknown, status = 200): Promise<boolean> => {
  bindFakeHost({ server: () => new Response(JSON.stringify(body), { status }) })
  return demoModeQuery.queryFn?.() ?? Promise.resolve(false)
}

test('demo mode is what /health says: on only with demo: true', async () => {
  expect(await readDemo({ ...health, demo: true })).toBe(true)
  expect(await readDemo(health)).toBe(false)
  expect(await readDemo({ ...health, demo: false })).toBe(false)
})

test('a server that fails, or answers something else, is not a demo', async () => {
  expect(await readDemo({ error: 'nope' }, 500)).toBe(false)
  expect(await readDemo({ status: 'ok' })).toBe(false)
  expect(await readDemo('not json')).toBe(false)

  bindFakeHost({
    server: () => {
      throw new TypeError('Failed to fetch')
    },
  })
  expect(await demoModeQuery.queryFn?.()).toBe(false)
})
