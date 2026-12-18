import { describe, expect, test } from 'bun:test'

import { createInMemoryAccounts, sampleAccount } from '../../../test/support/auth.ts'
import { createCapturingLogger } from '../../../test/support/logger.ts'
import { resolveDemoAccountFactory } from './resolve-demo-account.ts'

const demo = sampleAccount({ id: 'account-demo', username: 'demo', role: 'user' })

describe('resolveDemoAccount (§30.2)', () => {
  test('logs the account demo mode turns on for', () => {
    const logs = createCapturingLogger()
    const resolve = resolveDemoAccountFactory({
      accountRepository: createInMemoryAccounts([demo]).repository,
      logger: logs.logger,
    })
    expect(resolve('demo')).toEqual({
      kind: 'on',
      account: { id: 'account-demo', username: 'demo' },
    })
    expect(logs.lines).toEqual([
      {
        level: 'info',
        message: 'demo mode on',
        fields: { accountId: 'account-demo', username: 'demo' },
      },
    ])
  })

  test('a missing, admin or disabled account is a warning: demo mode stays off', () => {
    const logs = createCapturingLogger()
    const resolve = resolveDemoAccountFactory({
      accountRepository: createInMemoryAccounts([
        sampleAccount(),
        { ...demo, id: 'account-off', username: 'off', disabledAt: new Date() },
      ]).repository,
      logger: logs.logger,
    })
    expect(resolve('ghost')).toEqual({ kind: 'unavailable', reason: 'unknown' })
    expect(resolve('leo')).toEqual({ kind: 'unavailable', reason: 'not_a_user' })
    expect(resolve('off')).toEqual({ kind: 'unavailable', reason: 'disabled' })
    expect(
      logs.lines.map((line) => [line.level, line.fields['code'], line.fields['reason']]),
    ).toEqual([
      ['warn', 'demo/account_unavailable', 'unknown'],
      ['warn', 'demo/account_unavailable', 'not_a_user'],
      ['warn', 'demo/account_unavailable', 'disabled'],
    ])
  })

  test('nothing is logged without DEMO_ACCOUNT', () => {
    const logs = createCapturingLogger()
    const resolve = resolveDemoAccountFactory({
      accountRepository: createInMemoryAccounts([demo]).repository,
      logger: logs.logger,
    })
    expect(resolve(undefined)).toEqual({ kind: 'off' })
    expect(logs.lines).toEqual([])
  })
})
