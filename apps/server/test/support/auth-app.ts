import { Hono } from 'hono'

import type { DataPaths } from '../../src/core/data-paths.ts'
import type { EventBus } from '../../src/core/events.ts'
import type { PlaybackScope } from '../../src/core/playback/session.ts'
import { type ApiRoutes, createApi } from '../../src/entrypoints/http/api.ts'
import { createHttpApp } from '../../src/entrypoints/http/app.ts'
import type { AppEnv } from '../../src/entrypoints/http/context.ts'
import { buildAuthModule } from '../../src/entrypoints/modules/auth.ts'
import { buildEventsModule } from '../../src/entrypoints/modules/events.ts'
import { buildLogsModule } from '../../src/entrypoints/modules/logs.ts'
import { buildOperationsModule } from '../../src/entrypoints/modules/operations.ts'
import type { Platform } from '../../src/entrypoints/modules/platform.ts'
import {
  buildProfilesModule,
  buildVisibilityScopes,
} from '../../src/entrypoints/modules/profiles.ts'
import { buildSetupModule } from '../../src/entrypoints/modules/setup.ts'
import { createBunPasswordHasher } from '../../src/infrastructure/auth/bun-password-hasher.ts'
import { createStaticFiles } from '../../src/infrastructure/http/static-files.ts'
import type { Db } from '../../src/infrastructure/sqlite/database.ts'
import { toProfileRow } from '../../src/infrastructure/sqlite/profile-repository.ts'
import { toAccountRow } from '../../src/infrastructure/sqlite/account-repository.ts'
import { accounts, profiles } from '../../src/infrastructure/sqlite/schema/accounts.ts'
import { sampleAccount, sampleProfile } from './auth.ts'
import { createManualClock } from './clock.ts'
import { createTestDatabase } from './database.ts'
import { createRecordingEventBus, createRecordingJobQueue, createTestAfterCommit } from './fakes.ts'
import { silentLogger } from './logger.ts'
import { createTestPlatform } from './platform.ts'

export const adminPassword = 'correct horse battery'

const probeRoutes = () =>
  new Hono<AppEnv>()
    .get('/probe', (c) =>
      c.json({ account: c.get('account')?.username, profileId: c.get('profileId') }),
    )
    .post('/probe', (c) => c.json({ ok: true }))
const adminProbeRoutes = () => new Hono<AppEnv>().get('/libraries', (c) => c.json({ admin: true }))
/** Stands in for a media route (§20: media key, CORP): who asked, for which profile. */
const mediaProbeRoutes = () =>
  new Hono<AppEnv>().get('/images/:id', (c) =>
    c.json({ account: c.get('account')?.username, profileId: c.get('profileId') }),
  )

const unwired = <K extends keyof ApiRoutes>() => new Hono<AppEnv>() as unknown as ApiRoutes[K]

/**
 * The HTTP app with real auth (setup, sessions, profiles, media key, §20). `routes` wires more
 * route groups from modules built on the same platform; `jobs: 'queue'` keeps the platform's
 * SQLite job queue (jobs claimed through `platform.jobRepository`) instead of a recording one.
 */
export const createAuthTestApp = ({
  trustProxy = false,
  keepAliveMs,
  paths,
  jobs = 'recording',
  demoAccount,
  database,
  routes,
}: {
  trustProxy?: boolean
  keepAliveMs?: number
  paths?: DataPaths
  jobs?: 'recording' | 'queue'
  /** `DEMO_ACCOUNT` (§30): the username of the demo account; demo mode is off without it. */
  demoAccount?: string
  /**
   * An existing database, for a server restarted on its data: what `DEMO_ACCOUNT` names must
   * exist when the app is built (§30.2).
   */
  database?: Db
  routes?: (
    platform: Platform,
  ) => Partial<
    Pick<ApiRoutes, 'search' | 'progress' | 'watchlist' | 'playback' | 'stream' | 'tv' | 'adminTv'>
  >
} = {}) => {
  const db = database ?? createTestDatabase()
  const clock = createManualClock(new Date('2026-05-01T12:00:00.000Z'))
  const recording = createRecordingEventBus({ afterCommit: createTestAfterCommit(db) })
  let subscriptions = 0
  const eventBus: EventBus = {
    publish: recording.bus.publish,
    on: recording.bus.on,
    subscribe: (listener) => {
      subscriptions += 1
      const unsubscribe = recording.bus.subscribe(listener)
      return () => {
        subscriptions -= 1
        unsubscribe()
      }
    },
  }
  const platform = createTestPlatform({
    config: {
      port: 0,
      dataDir: paths?.root ?? '/nonexistent',
      trustProxy,
      logLevel: 'error',
      ...(demoAccount === undefined ? {} : { demoAccount }),
    },
    clock,
    eventBus,
    db,
    ...(paths === undefined ? {} : { paths }),
    ...(jobs === 'recording' ? { jobQueue: createRecordingJobQueue().queue } : {}),
  })
  const extraRoutes = routes?.(platform) ?? {}
  const { ids } = platform

  const endedPlayback: PlaybackScope[] = []
  const playbackSessions = { endWithin: (scope: PlaybackScope) => void endedPlayback.push(scope) }
  const auth = buildAuthModule(platform, { playbackSessions })
  const setup = buildSetupModule(platform, { authServices: auth.services })
  const visibilityScopes = buildVisibilityScopes(platform)
  const profilesModule = buildProfilesModule(platform, {
    playbackSessions,
    visibilityScopes,
    authServices: auth.services,
  })
  const events = buildEventsModule(platform, keepAliveMs === undefined ? {} : { keepAliveMs })
  const operations = buildOperationsModule(platform, {
    playbackSessions,
    metadataContext: { filesLeaving: () => () => {} },
  })
  const logs = buildLogsModule(platform, { file: ':memory:' })
  const baseline = subscriptions
  const api = createApi({
    middleware: auth.middleware,
    routes: {
      setup: setup.routes,
      auth: auth.routes,
      invitations: auth.invitationRoutes,
      profiles: profilesModule.routes,
      events: events.routes,
      catalog: probeRoutes() as unknown as ApiRoutes['catalog'],
      home: unwired<'home'>(),
      search: extraRoutes.search ?? unwired<'search'>(),
      progress: extraRoutes.progress ?? unwired<'progress'>(),
      watchlist: extraRoutes.watchlist ?? unwired<'watchlist'>(),
      playback: extraRoutes.playback ?? unwired<'playback'>(),
      stream: extraRoutes.stream ?? unwired<'stream'>(),
      adminLibraries: adminProbeRoutes() as unknown as ApiRoutes['adminLibraries'],
      adminFs: unwired<'adminFs'>(),
      adminSources: unwired<'adminSources'>(),
      images: mediaProbeRoutes() as unknown as ApiRoutes['images'],
      adminSourceReview: unwired<'adminSourceReview'>(),
      adminItems: unwired<'adminItems'>(),
      adminSettings: unwired<'adminSettings'>(),
      adminAccounts: auth.adminAccountRoutes,
      adminProfiles: profilesModule.adminRoutes,
      subtitles: unwired<'subtitles'>(),
      trickplay: unwired<'trickplay'>(),
      previews: unwired<'previews'>(),
      segments: unwired<'segments'>(),
      adminSegments: unwired<'adminSegments'>(),
      adminPlayback: unwired<'adminPlayback'>(),
      adminMissingSources: operations.routes.missingSources,
      adminJobs: operations.routes.jobs,
      adminLogs: logs.routes,
      adminNotifications: operations.routes.notifications,
      adminSystem: operations.routes.system,
      adminUpdates: unwired<'adminUpdates'>(),
      tv: extraRoutes.tv ?? unwired<'tv'>(),
      adminTv: extraRoutes.adminTv ?? unwired<'adminTv'>(),
      adminAssistants: unwired<'adminAssistants'>(),
      oauthConsent: unwired<'oauthConsent'>(),
    },
  })
  const app = createHttpApp({
    api,
    health: { version: 'test', runtime: 'test', demo: auth.demoMode },
    logger: silentLogger,
    ids,
    webFiles: createStaticFiles({ root: '/nonexistent' }),
  })

  const request = (path: string, init: RequestInit = {}) =>
    app.request(`http://localhost${path}`, init)

  const json = (
    method: string,
    path: string,
    body: unknown,
    headers: Record<string, string> = {},
  ) =>
    request(path, {
      method,
      headers: { 'content-type': 'application/json', origin: 'http://localhost', ...headers },
      body: JSON.stringify(body),
    })

  const as = (cookie: string) => ({
    get: (path: string, headers: Record<string, string> = {}) =>
      request(path, { headers: { cookie, ...headers } }),
    send: (method: string, path: string, body?: unknown, headers: Record<string, string> = {}) =>
      request(path, {
        method,
        headers: {
          cookie,
          origin: 'http://localhost',
          ...(body === undefined ? {} : { 'content-type': 'application/json' }),
          ...headers,
        },
        ...(body === undefined ? {} : { body: JSON.stringify(body) }),
      }),
  })

  const completeSetup = async (body: Record<string, unknown> = {}) => {
    const response = await json('POST', '/api/v1/setup', {
      username: 'leo',
      password: adminPassword,
      serverName: 'Maison',
      ...body,
    })
    if (response.status !== 201) throw new Error(`setup failed: ${await response.text()}`)
    return { response, cookie: sessionCookieOf(response) }
  }

  const login = (username: string, password: string, headers: Record<string, string> = {}) =>
    json('POST', '/api/v1/auth/login', { username, password }, headers)

  const addUser = async (username = 'zoe', password = 'another long password') => {
    const account = sampleAccount({
      id: `account-${username}`,
      username,
      role: 'user',
      passwordHash: await createBunPasswordHasher().hash(password),
    })
    db.insert(accounts).values(toAccountRow(account)).run()
    db.insert(profiles)
      .values(
        toProfileRow(
          sampleProfile({ id: `profile-${username}`, accountId: account.id, name: username }),
        ),
      )
      .run()
    return { account, password, profileId: `profile-${username}` }
  }

  return {
    app,
    db,
    platform,
    clock,
    eventBus,
    events: recording.events,
    operations,
    visibilityScope: visibilityScopes.resolve,
    endedPlayback,
    activeSubscriptions: () => subscriptions - baseline,
    stopEvents: events.stop,
    request,
    json,
    as,
    completeSetup,
    login,
    addUser,
  }
}

export const sessionCookieOf = (response: Response): string => {
  const header = response.headers
    .getSetCookie()
    .find((cookie) => cookie.startsWith('projo_session='))
  const pair = header?.split(';')[0]
  if (pair === undefined || pair === 'projo_session=') throw new Error('no session cookie')
  return pair
}

export const readUntil = async (
  reader: { read: () => Promise<{ done: boolean; value?: unknown }> },
  predicate: (text: string) => boolean,
  state: { text: string } = { text: '' },
): Promise<{ text: string; done: boolean }> => {
  const decoder = new TextDecoder()
  while (!predicate(state.text)) {
    const chunk = await reader.read()
    if (chunk.done) return { text: state.text, done: true }
    state.text += decoder.decode(chunk.value as Uint8Array)
  }
  return { text: state.text, done: false }
}
