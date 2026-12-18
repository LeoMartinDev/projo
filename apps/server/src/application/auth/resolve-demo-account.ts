import type { AccountRepository } from '../../core/auth/account.ts'
import { type DemoAccountResolution, resolveDemoAccount } from '../../core/auth/demo-account.ts'
import type { Logger } from '../../core/logger.ts'

type Deps = {
  accountRepository: Pick<AccountRepository, 'findByUsername'>
  logger: Logger
}

/**
 * Which account `DEMO_ACCOUNT` names, once, at startup (§30.2). An account that cannot be the
 * demo account is only a warning in the logs: demo mode stays off and the server starts.
 */
export const resolveDemoAccountFactory =
  ({ accountRepository, logger }: Deps) =>
  (username: string | undefined): DemoAccountResolution => {
    const resolved = resolveDemoAccount(
      username,
      username === undefined ? undefined : accountRepository.findByUsername(username),
    )
    if (resolved.kind === 'on') {
      logger.info('demo mode on', {
        accountId: resolved.account.id,
        username: resolved.account.username,
      })
    }
    if (resolved.kind === 'unavailable') {
      logger.warn('demo mode off: DEMO_ACCOUNT cannot be the demo account', {
        code: 'demo/account_unavailable',
        reason: resolved.reason,
        username,
      })
    }
    return resolved
  }

export type ResolveDemoAccount = ReturnType<typeof resolveDemoAccountFactory>
