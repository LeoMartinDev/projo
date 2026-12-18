import { appError, type AppError, err, ok, type Result } from '@projo/shared'

import type { DemoAccount } from '../../core/auth/demo-account.ts'
import type { RateLimiter } from '../../core/auth/ports.ts'
import type { Session } from '../../core/auth/session.ts'
import type { Logger } from '../../core/logger.ts'
import type { ProfileRepository } from '../../core/profile/profile.ts'
import type { OpenSession } from './open-session.ts'
import { loginRateLimitKeys } from './shared/login-rate-limit.ts'

type Deps = {
  profileRepository: Pick<ProfileRepository, 'listByAccount'>
  rateLimiter: RateLimiter
  openSession: OpenSession
  logger: Logger
}

export type LoginDemoError = AppError<'auth/rate_limited'>

/**
 * One-click sign-in of a visitor (§30.3): a session for the demo account, like a login's, and
 * "Who's watching?" by the rules of §13.6 (the only profile of the account is remembered,
 * several profiles ask).
 *
 * The rate limit is a login's (§20), by IP only: a visitor's click never takes a slot of the
 * administrator's password attempts on the same account, and a success frees nothing.
 */
export const loginDemoFactory =
  ({ profileRepository, rateLimiter, openSession, logger }: Deps) =>
  ({
    account,
    ip,
    userAgent,
  }: {
    account: DemoAccount
    ip: string
    userAgent: string
  }): Result<{ token: string; session: Session }, LoginDemoError> => {
    const key = loginRateLimitKeys({ ip, username: account.username }).ip
    const retryAfterMs = rateLimiter.blockedFor(key) ?? 0
    if (retryAfterMs > 0) {
      logger.warn('demo sign-in rate limited', { code: 'auth/rate_limited', ip })
      return err(
        appError('auth/rate_limited', 'too many sign-in attempts', {
          context: { retryAfterSeconds: Math.ceil(retryAfterMs / 1000) },
        }),
      )
    }
    rateLimiter.hit(key)

    const profiles = profileRepository.listByAccount(account.id)
    const onlyProfile = profiles.length === 1 ? profiles[0]?.id : undefined
    const { token, session } = openSession({
      accountId: account.id,
      kind: 'cookie',
      deviceName: 'Demo',
      userAgent,
      ...(onlyProfile === undefined ? {} : { lastProfileId: onlyProfile }),
    })
    logger.info('demo sign-in', { accountId: account.id, sessionId: session.id })
    return ok({ token, session })
  }

export type LoginDemo = ReturnType<typeof loginDemoFactory>
