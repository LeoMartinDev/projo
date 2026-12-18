import type { DemoErrorCode } from '@projo/shared'

import type { ErrorStatusMap } from './types.ts'

export const demoErrorStatus = {
  'demo/read_only': 403,
  // Never sent to a client: the startup warning that demo mode stays off (§30.2).
  'demo/account_unavailable': 500,
} satisfies ErrorStatusMap<DemoErrorCode>
