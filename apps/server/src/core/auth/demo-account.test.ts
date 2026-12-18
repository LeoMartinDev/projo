import { describe, expect, test } from 'bun:test'

import { sampleAccount } from '../../../test/support/auth.ts'
import { isDemoAccountUsable, resolveDemoAccount } from './demo-account.ts'

const user = sampleAccount({ id: 'account-demo', username: 'demo', role: 'user' })

describe('resolveDemoAccount (§30.2)', () => {
  test('off without the variable, whatever the account', () => {
    expect(resolveDemoAccount(undefined, user)).toEqual({ kind: 'off' })
    expect(resolveDemoAccount(undefined, undefined)).toEqual({ kind: 'off' })
  })

  test('on for an enabled user account', () => {
    expect(resolveDemoAccount('demo', user)).toEqual({
      kind: 'on',
      account: { id: 'account-demo', username: 'demo' },
    })
  })

  test('unavailable for an unknown, admin or disabled account', () => {
    expect(resolveDemoAccount('ghost', undefined)).toEqual({
      kind: 'unavailable',
      reason: 'unknown',
    })
    expect(resolveDemoAccount('leo', sampleAccount())).toEqual({
      kind: 'unavailable',
      reason: 'not_a_user',
    })
    expect(
      resolveDemoAccount('demo', sampleAccount({ role: 'user', disabledAt: new Date() })),
    ).toEqual({ kind: 'unavailable', reason: 'disabled' })
  })
})

describe('isDemoAccountUsable (§30.2)', () => {
  test('an enabled user, and nothing else', () => {
    expect(isDemoAccountUsable(user)).toBe(true)
    expect(isDemoAccountUsable(undefined)).toBe(false)
    expect(isDemoAccountUsable(sampleAccount())).toBe(false)
    expect(isDemoAccountUsable({ ...user, disabledAt: new Date() })).toBe(false)
  })
})
