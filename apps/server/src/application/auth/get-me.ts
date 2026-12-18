import { appError, type AppError, err, ok, type Result } from '@projo/shared'

import type { AccountRepository } from '../../core/auth/account.ts'
import { toAuthAccount } from '../../core/auth/account.ts'
import type { AuthAccount } from '../../core/auth/principal.ts'
import type { Profile, ProfileRepository } from '../../core/profile/profile.ts'

type Deps = {
  accountRepository: AccountRepository
  profileRepository: ProfileRepository
  /** Whether the account is the read-only demo account (§30.4). */
  isDemoAccount?: (accountId: string) => boolean
}

export type Me = {
  account: AuthAccount
  profiles: Profile[]
  activeProfileId?: string
  needsProfileSelection: boolean
  /** The account is the read-only demo account (§30.4). */
  demoAccount: boolean
}

export const getMeFactory =
  ({ accountRepository, profileRepository, isDemoAccount = () => false }: Deps) =>
  ({
    accountId,
    activeProfileId,
  }: {
    accountId: string
    activeProfileId: string | undefined
  }): Result<Me, AppError<'auth/unauthenticated'>> => {
    const account = accountRepository.findById(accountId)
    if (account === undefined) return err(appError('auth/unauthenticated', 'unknown account'))
    const profiles = profileRepository.listByAccount(account.id)
    const active = profiles.find((profile) => profile.id === activeProfileId)?.id
    return ok({
      account: toAuthAccount(account),
      profiles,
      ...(active === undefined ? {} : { activeProfileId: active }),
      needsProfileSelection: active === undefined,
      demoAccount: isDemoAccount(account.id),
    })
  }

export type GetMe = ReturnType<typeof getMeFactory>
