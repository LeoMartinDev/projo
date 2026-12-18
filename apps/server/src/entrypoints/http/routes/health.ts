import { Hono } from 'hono'

import type { HealthResponse } from '@projo/shared/api/common'

import type { AppEnv } from '../context.ts'

export type HealthRoutesDeps = {
  version: string
  runtime: string
  /** Demo mode is on (§30.3): `/health` says so, so that the login page offers the one click. */
  demo: () => boolean
}

export const healthRoutes = ({ version, runtime, demo }: HealthRoutesDeps) =>
  new Hono<AppEnv>().get('/health', (c) =>
    c.json({
      status: 'ok',
      version,
      runtime,
      // §30.3: demo mode is on. Additive: a client of an older server never sees it.
      ...(demo() ? { demo: true } : {}),
    } satisfies HealthResponse),
  )
