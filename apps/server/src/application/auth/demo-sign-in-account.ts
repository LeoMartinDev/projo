import { appError, type AppError, err, ok, type Result } from '@projo/shared'

import type { AccountRepository } from '../../core/auth/account.ts'
import { type DemoAccount, isDemoAccountUsable } from '../../core/auth/demo-account.ts'

type Deps = {
  accountRepository: Pick<AccountRepository, 'findById'>
}

export type DemoSignInAccountError = AppError<'common/not_found'>

/**
 * The account a one-click sign-in opens a session for (§30.3): the one resolved at startup,
 * while it is still an enabled `user`. Demo mode off, or the account changed since, is a 404:
 * the route does not exist.
 */
export const demoSignInAccountFactory =
  ({ accountRepository }: Deps) =>
  (configured: DemoAccount | undefined): Result<DemoAccount, DemoSignInAccountError> => {
    if (configured === undefined) return err(appError('common/not_found', 'demo mode is off'))
    return isDemoAccountUsable(accountRepository.findById(configured.id))
      ? ok(configured)
      : err(appError('common/not_found', 'demo mode is off'))
  }

export type DemoSignInAccount = ReturnType<typeof demoSignInAccountFactory>

/** What the route asks: the account of the one click, 404 when demo mode is off. */
export type DemoSignIn = () => Result<DemoAccount, DemoSignInAccountError>
