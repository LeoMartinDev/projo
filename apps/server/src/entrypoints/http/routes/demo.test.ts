import { afterAll, beforeAll, describe, expect, test } from 'bun:test'
import { basename, dirname } from 'node:path'

import { desktopOrigins } from '@projo/shared/api/desktop'

import { createAuthTestApp, sessionCookieOf } from '../../../../test/support/auth-app.ts'
import {
  insertItem,
  insertLibrary,
  insertSource,
} from '../../../../test/support/catalog-fixtures.ts'
import { createTempDir } from '../../../../test/support/database.ts'
import { generateVideo, hasFfmpeg } from '../../../../test/support/media.ts'
import { dataPathsFor } from '../../../core/data-paths.ts'
import type { Platform } from '../../modules/platform.ts'
import { buildPlaybackModule } from '../../modules/playback.ts'
import { buildProgressModule } from '../../modules/progress.ts'

type ErrorBody = { error: { code: string } }
const errorCode = async (response: Response) => ((await response.json()) as ErrorBody).error.code

type Me = {
  account: { id: string; username: string; role: string }
  profiles: { id: string; name: string }[]
  activeProfileId?: string
  needsProfileSelection: boolean
}

const demoProfileId = 'profile-demo'

const media = createTempDir('projo-demo-media-')
let mp4Path = ''
beforeAll(async () => {
  if (!hasFfmpeg()) return
  mp4Path = await generateVideo(media.path, {
    container: 'mp4',
    video: 'h264',
    audio: 'aac',
    durationS: 4,
  })
})
afterAll(() => media.cleanup())

/** The viewer routes of the real modules, on the platform the auth app is built on. */
const viewerRoutes = (platform: Platform) => {
  const visibilityScope = () => ({})
  const progress = buildProgressModule(platform, { visibilityScope })
  const playback = buildPlaybackModule(platform, { visibilityScope })
  return {
    progress: progress.routes,
    watchlist: progress.watchlistRoutes,
    playback: playback.routes,
    stream: playback.streamRoutes,
  }
}

/**
 * The instance `docs/demo.md` describes: first launch (admin `leo`), the demo account created by
 * the admin with one profile, another user (`zoe`), then the server restarted with
 * `DEMO_ACCOUNT=demo` (§30.2: the account is resolved at startup).
 */
const instance = async ({
  demoAccount = 'demo',
  paths,
}: { demoAccount?: string | 'off'; paths?: ReturnType<typeof dataPathsFor> } = {}) => {
  const first = createAuthTestApp()
  const { cookie: adminCookie } = await first.completeSetup()
  await first.addUser('demo', 'a demo account password')
  const zoe = await first.addUser('zoe')
  const t = createAuthTestApp({
    database: first.db,
    ...(demoAccount === 'off' ? {} : { demoAccount }),
    ...(paths === undefined ? {} : { paths }),
    routes: viewerRoutes,
  })
  return {
    t,
    zoe,
    admin: t.as(adminCookie),
    other: t.as(sessionCookieOf(await t.login('zoe', zoe.password))),
  }
}

const click = (t: ReturnType<typeof createAuthTestApp>, headers: Record<string, string> = {}) =>
  t.request('/api/v1/auth/demo', {
    method: 'POST',
    headers: { origin: 'http://localhost', ...headers },
  })

const demoSession = async (t: ReturnType<typeof createAuthTestApp>) => {
  const response = await click(t)
  const cookie = sessionCookieOf(response)
  return { response, cookie, web: t.as(cookie) }
}

describe('demo mode off (DEMO_ACCOUNT unset)', () => {
  test('nothing of the demo exists', async () => {
    const { t, zoe } = await instance({ demoAccount: 'off' })
    expect(await (await t.request('/health')).json()).toEqual({
      status: 'ok',
      version: 'test',
      runtime: 'test',
    })
    const refused = await click(t)
    expect(refused.status).toBe(404)
    expect(await errorCode(refused)).toBe('common/not_found')

    // The writes refused below are allowed for anyone.
    const other = t.as(sessionCookieOf(await t.login('zoe', zoe.password)))
    expect(
      (await other.send('PATCH', `/api/v1/profiles/${zoe.profileId}`, { name: 'Z' })).status,
    ).toBe(200)
    expect((await other.send('POST', '/api/v1/profiles', { name: 'Zoe 2' })).status).toBe(201)
  })
})

describe('demo mode on: one-click sign-in (§30.3)', () => {
  test('one click opens a session on the demo account; a single profile is used at once', async () => {
    const { t } = await instance()
    expect(await (await t.request('/health')).json()).toMatchObject({ demo: true })

    const { response, cookie, web } = await demoSession(t)
    expect(response.status).toBe(200)
    expect(response.headers.get('set-cookie')).toContain('HttpOnly')
    const me = (await response.json()) as Me
    expect(me).toMatchObject({
      account: { username: 'demo', role: 'user' },
      activeProfileId: demoProfileId,
      needsProfileSelection: false,
    })
    expect((await web.get('/api/v1/auth/me')).status).toBe(200)
    expect(cookie.startsWith('projo_session=')).toBe(true)
  })

  test('with several profiles the visitor lands on "Who is watching?", then picks one', async () => {
    const { t, admin } = await instance()
    // The admin adds the second profile of the demo account (French, English: docs/demo.md).
    const created = await admin.send('POST', '/api/v1/admin/accounts/account-demo/profiles', {
      name: 'English',
      uiLocale: 'en',
    })
    expect(created.status).toBe(201)
    const english = (await created.json()) as { id: string }

    const { response, web } = await demoSession(t)
    const me = (await response.json()) as Me
    expect(me).toMatchObject({ needsProfileSelection: true })
    expect(me.activeProfileId).toBeUndefined()

    const selected = await web.send('POST', `/api/v1/profiles/${english.id}/select`, {})
    expect(selected.status).toBe(200)
    expect(await selected.json()).toMatchObject({
      activeProfileId: english.id,
      needsProfileSelection: false,
    })
    expect(await (await web.get('/api/v1/auth/me')).json()).toMatchObject({
      activeProfileId: english.id,
    })
  })

  test('a desktop origin is refused: it opens a session with a bearer, never a cookie', async () => {
    const { t } = await instance()
    const response = await click(t, { origin: desktopOrigins[0] ?? '' })
    expect(response.status).toBe(403)
    expect(await errorCode(response)).toBe('auth/origin_mismatch')
  })

  test('rate limited by IP after 10 clicks, with Retry-After', async () => {
    const { t } = await instance()
    for (let i = 0; i < 10; i += 1) expect((await click(t)).status).toBe(200)
    const blocked = await click(t)
    expect(blocked.status).toBe(429)
    expect(await errorCode(blocked)).toBe('auth/rate_limited')
    expect(Number(blocked.headers.get('retry-after'))).toBeGreaterThan(0)
  })
})

describe('the read-only demo account (§30.4)', () => {
  test('every account and profile change is 403 demo/read_only, and works for the others', async () => {
    const { t, zoe, admin, other } = await instance()
    const { web } = await demoSession(t)

    const refused: [string, string, unknown][] = [
      [
        'POST',
        '/api/v1/auth/password',
        { currentPassword: 'whatever', newPassword: 'a new long password' },
      ],
      ['POST', '/api/v1/auth/tokens', { deviceName: 'iPhone' }],
      ['POST', '/api/v1/auth/pairings', {}],
      ['GET', '/api/v1/auth/sessions', undefined],
      ['DELETE', '/api/v1/auth/sessions/whatever', undefined],
      ['POST', '/api/v1/profiles', { name: 'New' }],
      ['PATCH', `/api/v1/profiles/${demoProfileId}`, { name: 'Renamed', autoplayNext: false }],
      ['DELETE', `/api/v1/profiles/${demoProfileId}`, {}],
      ['POST', `/api/v1/profiles/${demoProfileId}/verify-pin`, { pin: '1234' }],
      ['POST', '/api/v1/oauth/authorize', { decision: 'allow' }],
      ['POST', '/api/v1/admin/accounts', { username: 'new', password: 'a new long password' }],
    ]
    for (const [method, path, body] of refused) {
      const response = await web.send(method, path, body)
      expect(`${method} ${path}: ${response.status}`).toBe(`${method} ${path}: 403`)
      expect(`${method} ${path}: ${await errorCode(response)}`).toBe(
        `${method} ${path}: demo/read_only`,
      )
    }
    // Nothing changed: the profile still has its name.
    const me = (await (await web.get('/api/v1/auth/me')).json()) as Me
    expect(me.profiles).toEqual([expect.objectContaining({ name: 'demo' })])

    // The same writes for another user of the same instance, and for the admin.
    expect((await other.send('POST', '/api/v1/auth/tokens', { deviceName: 'iPhone' })).status).toBe(
      201,
    )
    expect((await other.send('POST', '/api/v1/auth/pairings')).status).toBe(201)
    expect((await other.send('GET', '/api/v1/auth/sessions')).status).toBe(200)
    expect((await other.send('POST', '/api/v1/profiles', { name: 'Zoe 2' })).status).toBe(201)
    const zoeProfiles = (await (await other.get('/api/v1/profiles')).json()) as {
      items: { id: string; name: string }[]
    }
    const second = zoeProfiles.items.find((profile) => profile.name === 'Zoe 2')
    expect(
      (await other.send('PATCH', `/api/v1/profiles/${zoe.profileId}`, { name: 'Z' })).status,
    ).toBe(200)
    expect((await other.send('DELETE', `/api/v1/profiles/${second?.id}`)).status).toBe(204)
    expect(
      (
        await other.send('POST', '/api/v1/auth/password', {
          currentPassword: zoe.password,
          newPassword: 'another long password',
        })
      ).status,
    ).toBe(204)
    // The admin on the same instance is never restricted.
    expect((await admin.send('POST', '/api/v1/profiles', { name: 'Léo 2' })).status).toBe(201)
    expect((await admin.get('/api/v1/admin/accounts')).status).toBe(200)
    expect(
      (await admin.send('PATCH', `/api/v1/profiles/${demoProfileId}`, { name: 'Demo' })).status,
    ).toBe(200)
  })

  test('progress, watched and My list work for the demo account', async () => {
    const { t } = await instance()
    insertLibrary(t.db)
    insertItem(t.db, { id: 'movie-1', kind: 'movie' })
    insertSource(t.db, { id: 'source-1', itemId: 'movie-1' })
    const { web } = await demoSession(t)
    await web.send('POST', `/api/v1/profiles/${demoProfileId}/select`, {})
    const profile = { 'x-profile-id': demoProfileId }

    const progress = await web.send(
      'PUT',
      '/api/v1/items/movie-1/progress',
      { positionMs: 42_000, durationMs: 600_000 },
      profile,
    )
    expect(progress.status).toBe(200)
    expect(await progress.json()).toMatchObject({
      itemId: 'movie-1',
      progress: { positionMs: 42_000, state: 'in_progress' },
    })

    const watched = await web.send('POST', '/api/v1/items/movie-1/watched', {}, profile)
    expect(watched.status).toBe(200)
    expect(await watched.json()).toMatchObject({ progress: { watched: true } })
    expect((await web.send('DELETE', '/api/v1/items/movie-1/watched', {}, profile)).status).toBe(
      200,
    )
    expect(
      (await web.send('POST', '/api/v1/items/movie-1/hide-from-continue', {}, profile)).status,
    ).toBe(200)

    expect((await web.send('POST', '/api/v1/watchlist/movie-1', {}, profile)).status).toBe(200)
    const listed = await web.get('/api/v1/watchlist', profile)
    expect(listed.status).toBe(200)
    expect(((await listed.json()) as { items: unknown[] }).items).toHaveLength(1)
    expect((await web.send('DELETE', '/api/v1/watchlist/movie-1', undefined, profile)).status).toBe(
      200,
    )

    // Choosing audio and subtitle tracks during playback: track memory per title.
    const memory = await web.send(
      'PUT',
      '/api/v1/items/movie-1/track-preferences',
      { subtitlesEnabled: true, subtitleLanguage: 'fr' },
      profile,
    )
    expect(memory.status).toBe(200)
    expect(
      (await web.send('DELETE', '/api/v1/items/movie-1/track-preferences', undefined, profile))
        .status,
    ).toBe(204)
  })

  test.skipIf(!hasFfmpeg())('playback works for the demo account', async () => {
    const { t } = await instance({ paths: dataPathsFor(media.path) })
    insertLibrary(t.db, { rootPath: dirname(mp4Path) })
    insertItem(t.db, { id: 'movie-1', kind: 'movie' })
    insertSource(t.db, {
      id: 'source-1',
      itemId: 'movie-1',
      relativePath: basename(mp4Path),
      extension: 'mp4',
    })
    const { web } = await demoSession(t)
    await web.send('POST', `/api/v1/profiles/${demoProfileId}/select`, {})
    const profile = { 'x-profile-id': demoProfileId }

    const created = await web.send(
      'POST',
      '/api/v1/playback/sessions',
      {
        itemId: 'movie-1',
        capabilities: { videoCodecs: ['avc1'], audioCodecs: ['mp4a.40.2'], hls: 'mse' },
      },
      profile,
    )
    expect(created.status).toBe(201)
    const session = (await created.json()) as { id: string; mode: string }
    expect(session.mode).toBe('direct')

    const beat = await web.send(
      'PUT',
      `/api/v1/playback/sessions/${session.id}/heartbeat`,
      { positionMs: 2_000 },
      profile,
    )
    expect(beat.status).toBe(200)
    expect(await beat.json()).toMatchObject({ sessionId: session.id, positionMs: 2_000 })
    expect(
      (await web.send('DELETE', `/api/v1/playback/sessions/${session.id}`, undefined, profile))
        .status,
    ).toBe(200)
  })

  test('a role change, a disabling or a deletion of the demo account takes effect at once', async () => {
    const { t, admin } = await instance()
    const { web } = await demoSession(t)
    expect((await web.send('POST', '/api/v1/profiles', { name: 'New' })).status).toBe(403)

    // Promoted by the admin: no longer a usable demo account, and the one-click sign-in is 404…
    await admin.send('PATCH', '/api/v1/admin/accounts/account-demo', { role: 'admin' })
    expect((await click(t)).status).toBe(404)
    expect(await (await t.request('/health')).json()).not.toHaveProperty('demo')
    // …while the session already opened stays read-only until it expires.
    expect((await web.send('POST', '/api/v1/profiles', { name: 'New' })).status).toBe(403)
    expect((await web.get('/api/v1/admin/accounts')).status).toBe(403)

    // Deleted: the session is gone.
    await admin.send('DELETE', '/api/v1/admin/accounts/account-demo', { confirmUsername: 'demo' })
    expect((await web.get('/api/v1/auth/me')).status).toBe(401)
  })
})

describe('DEMO_ACCOUNT that cannot be the demo account (§30.2)', () => {
  test('unknown or admin: demo mode stays off and the server answers', async () => {
    for (const demoAccount of ['ghost', 'leo']) {
      const { t, other } = await instance({ demoAccount })
      expect(await (await t.request('/health')).json()).not.toHaveProperty('demo')
      expect((await click(t)).status).toBe(404)
      expect((await other.send('POST', '/api/v1/profiles', { name: 'Zoe 2' })).status).toBe(201)
    }
  })

  test('a disabled account: demo mode stays off', async () => {
    const first = createAuthTestApp()
    const { cookie } = await first.completeSetup()
    const demo = await first.addUser('demo', 'a demo account password')
    await first
      .as(cookie)
      .send('PATCH', `/api/v1/admin/accounts/${demo.account.id}`, { disabled: true })
    const t = createAuthTestApp({ database: first.db, demoAccount: 'demo' })
    expect((await click(t)).status).toBe(404)
    expect(await (await t.request('/health')).json()).not.toHaveProperty('demo')
  })
})
