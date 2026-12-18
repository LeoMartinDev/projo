import { z } from 'zod'

import { appError, type AppError, err, ok, type Result } from '@projo/shared'

import { logLevels, type LogLevel } from '../core/logger.ts'

export type Config = {
  port: number
  dataDir: string
  trustProxy: boolean
  logLevel: LogLevel
  /** Username of the demo account (§30); demo mode is off without it. */
  demoAccount?: string
}

const booleanFromEnv = z
  .enum(['true', 'false', '1', '0'])
  .transform((value) => value === 'true' || value === '1')

const envSchema = z.object({
  PORT: z.coerce.number().int().min(0).max(65_535).default(8080),
  DATA_DIR: z.string().min(1).default('/data'),
  TRUST_PROXY: booleanFromEnv.default(false),
  LOG_LEVEL: z.enum(logLevels).default('info'),
  // Any text: a name that matches no account only turns demo mode off, with a warning (§30.2).
  DEMO_ACCOUNT: z.string().trim().min(1).max(64).optional(),
})

export const loadConfig = (
  env: Record<string, string | undefined>,
): Result<Config, AppError<'config/invalid'>> => {
  const parsed = envSchema.safeParse({
    PORT: env['PORT'] || undefined,
    DATA_DIR: env['DATA_DIR'] || undefined,
    TRUST_PROXY: env['TRUST_PROXY']?.toLowerCase() || undefined,
    LOG_LEVEL: env['LOG_LEVEL']?.toLowerCase() || undefined,
    DEMO_ACCOUNT: env['DEMO_ACCOUNT']?.trim() || undefined,
  })
  if (!parsed.success) {
    return err(
      appError('config/invalid', 'invalid environment configuration', {
        context: { issues: z.flattenError(parsed.error).fieldErrors },
      }),
    )
  }
  return ok({
    port: parsed.data.PORT,
    dataDir: parsed.data.DATA_DIR,
    trustProxy: parsed.data.TRUST_PROXY,
    logLevel: parsed.data.LOG_LEVEL,
    ...(parsed.data.DEMO_ACCOUNT === undefined ? {} : { demoAccount: parsed.data.DEMO_ACCOUNT }),
  })
}
