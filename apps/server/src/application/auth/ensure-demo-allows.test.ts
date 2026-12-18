import { describe, expect, test } from 'bun:test'

import { demoAccountOf, ensureDemoAllowsFactory } from './ensure-demo-allows.ts'

const configured = { id: 'account-demo', username: 'demo' }

describe('ensureDemoAllows (§30.4)', () => {
  const ensure = ensureDemoAllowsFactory()
  const asDemo = { accountId: 'account-demo', demoAccount: configured }

  test('the demo account is refused whatever it is not allowed to do', () => {
    expect(ensure({ ...asDemo, allowed: false })).toMatchObject({
      ok: false,
      error: { code: 'demo/read_only', context: { accountId: 'account-demo' } },
    })
  })

  test('a viewer action is allowed, and so is every other account', () => {
    expect(ensure({ ...asDemo, allowed: true })).toEqual({ ok: true, value: undefined })
    expect(ensure({ accountId: 'account-1', demoAccount: undefined, allowed: false })).toEqual({
      ok: true,
      value: undefined,
    })
  })
})

describe('demoAccountOf (§30.4)', () => {
  test('the account resolved at startup, by id and by nothing else', () => {
    expect(demoAccountOf(configured, 'account-demo')).toEqual(configured)
    expect(demoAccountOf(configured, 'account-zoe')).toBeUndefined()
    expect(demoAccountOf(undefined, 'account-demo')).toBeUndefined()
  })
})
