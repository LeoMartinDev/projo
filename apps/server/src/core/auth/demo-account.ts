import type { Account } from './account.ts'

/**
 * Why the account `DEMO_ACCOUNT` names cannot be the demo account (§30.2): unknown, or not a
 * plain enabled `user`. An admin is refused too: the demo account must never reach `/admin/*`.
 */
export type DemoAccountRefusal = 'unknown' | 'not_a_user' | 'disabled'

/** The account demo mode is on for, as resolved at startup. */
export type DemoAccount = { id: string; username: string }

export type DemoAccountResolution =
  | { kind: 'off' }
  | { kind: 'on'; account: DemoAccount }
  | { kind: 'unavailable'; reason: DemoAccountRefusal }

/** Whether the account is still what demo mode requires: an enabled `user`. */
export const isDemoAccountUsable = (account: Account | undefined): account is Account =>
  account !== undefined && account.role === 'user' && account.disabledAt === undefined

export const resolveDemoAccount = (
  configured: string | undefined,
  account: Account | undefined,
): DemoAccountResolution => {
  if (configured === undefined) return { kind: 'off' }
  if (account === undefined) return { kind: 'unavailable', reason: 'unknown' }
  if (account.role !== 'user') return { kind: 'unavailable', reason: 'not_a_user' }
  if (account.disabledAt !== undefined) return { kind: 'unavailable', reason: 'disabled' }
  return { kind: 'on', account: { id: account.id, username: account.username } }
}
