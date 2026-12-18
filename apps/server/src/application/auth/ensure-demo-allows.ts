import { appError, type AppError, err, ok, type Result } from '@projo/shared'

import type { DemoAccount } from '../../core/auth/demo-account.ts'

export type EnsureDemoAllowsError = AppError<'demo/read_only'>

/**
 * What the demo account may do (§30.4): `allowed` says whether the request is one of the viewer
 * actions; every other one is refused with `demo/read_only`, checked by the HTTP middleware.
 */
export const ensureDemoAllowsFactory =
  () =>
  (actor: {
    accountId: string
    demoAccount: DemoAccount | undefined
    allowed: boolean
  }): Result<void, EnsureDemoAllowsError> =>
    actor.demoAccount !== undefined && !actor.allowed
      ? err(
          appError('demo/read_only', 'the demo account is read-only', {
            context: { accountId: actor.accountId },
          }),
        )
      : ok()

export type EnsureDemoAllows = ReturnType<typeof ensureDemoAllowsFactory>

/**
 * The demo account a request is signed in as, if any: the account resolved at startup, by id
 * (never by name, so that another account cannot inherit its refusals). It stays the demo
 * account once resolved: the sessions already opened are read-only until they expire (§30.2).
 */
export const demoAccountOf = (
  configured: DemoAccount | undefined,
  accountId: string,
): DemoAccount | undefined => (configured?.id === accountId ? configured : undefined)
