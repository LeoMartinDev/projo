import { useQuery } from '@tanstack/react-query'
import { useRouterState } from '@tanstack/react-router'
import { useTranslation } from 'react-i18next'

import { healthResponseSchema } from '@projo/shared/api/common'

import { isPlayerPath } from '../../features/player/player-path.ts'
import { serverFetch } from '../api/client.ts'
import { isDemoAccount } from '../session/active-profile.ts'
import { sessionQuery } from '../session/session.ts'
import './demo-banner.css'

/** Whether the server runs in demo mode (§30.3), read once on the sign-in page. */
export const demoModeQuery = {
  queryKey: ['demo-mode'],
  queryFn: async (): Promise<boolean> => {
    const response = await serverFetch('/health', { cache: 'no-store' }).catch(() => undefined)
    if (response === undefined || !response.ok) return false
    const health = healthResponseSchema.safeParse(await response.json().catch(() => undefined))
    return health.success && health.data.demo === true
  },
  staleTime: Number.POSITIVE_INFINITY,
}

/**
 * "projo demo — install it at home", for the visitor signed in as the demo account (§30.5):
 * discreet, on every page but the player, linking to the website.
 */
export const DemoBanner = () => {
  const { t } = useTranslation()
  const playing = useRouterState({ select: (state) => isPlayerPath(state.location.pathname) })
  const session = useQuery(sessionQuery)
  const demo = session.data?.status === 'signed_in' && isDemoAccount(session.data.me)
  if (!demo || playing) return undefined
  return (
    <a
      className="demo-banner"
      href="https://getprojo.com"
      target="_blank"
      rel="noreferrer noopener"
    >
      {t('demo.banner')}
    </a>
  )
}
