import { describe, expect, test } from 'bun:test'

import { createInMemoryAccounts, sampleAccount } from '../../../test/support/auth.ts'
import { demoSignInAccountFactory } from './demo-sign-in-account.ts'

const demo = sampleAccount({ id: 'account-demo', username: 'demo', role: 'user' })
const configured = { id: 'account-demo', username: 'demo' }

const signInAccount = (accounts = [demo]) =>
  demoSignInAccountFactory({ accountRepository: createInMemoryAccounts(accounts).repository })

describe('demoSignInAccount (§30.3)', () => {
  test('the resolved account while it is still an enabled user; 404 when demo mode is off', () => {
    const resolve = signInAccount()
    expect(resolve(configured)).toEqual({ ok: true, value: configured })
    expect(resolve(undefined)).toMatchObject({ ok: false, error: { code: 'common/not_found' } })
  })

  test('404 once the account was promoted, disabled or deleted', () => {
    expect(signInAccount([{ ...demo, role: 'admin' }])(configured)).toMatchObject({
      ok: false,
      error: { code: 'common/not_found' },
    })
    expect(signInAccount([{ ...demo, disabledAt: new Date() }])(configured)).toMatchObject({
      ok: false,
      error: { code: 'common/not_found' },
    })
    expect(signInAccount([])(configured)).toMatchObject({
      ok: false,
      error: { code: 'common/not_found' },
    })
  })
})
