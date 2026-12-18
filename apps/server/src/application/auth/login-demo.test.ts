import { describe, expect, test } from 'bun:test'

import {
  createCountingRateLimiter,
  createFakeSessionTokens,
  createInMemoryProfiles,
  createInMemorySessions,
  sampleProfile,
} from '../../../test/support/auth.ts'
import { createManualClock } from '../../../test/support/clock.ts'
import { createSequentialIds } from '../../../test/support/fakes.ts'
import { silentLogger } from '../../../test/support/logger.ts'
import { loginDemoFactory } from './login-demo.ts'
import { openSessionFactory } from './open-session.ts'
import { loginRateLimitKeys } from './shared/login-rate-limit.ts'

const account = { id: 'account-demo', username: 'demo' }
const input = { ip: '10.0.0.1', userAgent: 'Firefox/1 Linux' }
const demoProfile = sampleProfile({ id: 'profile-demo', accountId: 'account-demo', name: 'Démo' })

const world = (profiles = [demoProfile]) => {
  const sessionStore = createInMemorySessions()
  const rate = createCountingRateLimiter(10)
  const loginDemo = loginDemoFactory({
    profileRepository: createInMemoryProfiles(profiles).repository,
    rateLimiter: rate.limiter,
    openSession: openSessionFactory({
      sessionRepository: sessionStore.repository,
      sessionTokens: createFakeSessionTokens(),
      clock: createManualClock(),
      ids: createSequentialIds('session-'),
    }),
    logger: silentLogger,
  })
  return { loginDemo, sessions: sessionStore.sessions, rate }
}

describe('loginDemo (§30.3)', () => {
  test('opens a cookie session of the demo account, remembering its only profile', () => {
    const t = world()
    const result = t.loginDemo({ ...input, account })
    expect(result.ok).toBe(true)
    if (!result.ok) return
    expect(result.value.session).toMatchObject({
      accountId: 'account-demo',
      kind: 'cookie',
      deviceName: 'Demo',
      lastProfileId: 'profile-demo',
    })
    expect(t.sessions.size).toBe(1)
  })

  test('several profiles: the session remembers none, "Who is watching?" asks', () => {
    const t = world([demoProfile, sampleProfile({ id: 'profile-en', accountId: 'account-demo' })])
    const result = t.loginDemo({ ...input, account })
    expect(result.ok).toBe(true)
    if (!result.ok) return
    expect(result.value.session.lastProfileId).toBeUndefined()
  })

  test('rate limited by IP after 10 attempts, never on the account slot', () => {
    const t = world()
    for (let i = 0; i < 10; i += 1) {
      expect(t.loginDemo({ ...input, account }).ok).toBe(true)
    }
    expect(t.loginDemo({ ...input, account })).toMatchObject({
      ok: false,
      error: { code: 'auth/rate_limited', context: { retryAfterSeconds: 60 } },
    })
    expect(t.rate.hits.get(loginRateLimitKeys({ ip: input.ip, username: 'demo' }).username)).toBe(
      undefined,
    )
  })
})
