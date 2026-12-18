import { describe, expect, test } from 'bun:test'

import { demoAllows } from './demo-read-only.ts'

describe('demoAllows (§30.4)', () => {
  test('the session, picking a profile and the invitations are allowed', () => {
    expect(demoAllows('POST', '/auth/demo')).toBe(true)
    expect(demoAllows('POST', '/auth/login')).toBe(true)
    expect(demoAllows('POST', '/auth/logout')).toBe(true)
    expect(demoAllows('GET', '/auth/me')).toBe(true)
    expect(demoAllows('POST', '/auth/pairings/claim')).toBe(true)
    expect(demoAllows('GET', '/invitations/abc')).toBe(true)
    expect(demoAllows('POST', '/invitations/abc/accept')).toBe(true)
    expect(demoAllows('GET', '/profiles')).toBe(true)
    expect(demoAllows('POST', '/profiles/p1/select')).toBe(true)
  })

  test('account and profile changes are refused', () => {
    expect(demoAllows('POST', '/auth/password')).toBe(false)
    expect(demoAllows('POST', '/auth/tokens')).toBe(false)
    expect(demoAllows('POST', '/auth/pairings')).toBe(false)
    expect(demoAllows('GET', '/auth/sessions')).toBe(false)
    expect(demoAllows('DELETE', '/auth/sessions/s1')).toBe(false)
    expect(demoAllows('POST', '/oauth/authorize')).toBe(false)
    expect(demoAllows('POST', '/profiles')).toBe(false)
    expect(demoAllows('PATCH', '/profiles/p1')).toBe(false)
    expect(demoAllows('DELETE', '/profiles/p1')).toBe(false)
    expect(demoAllows('POST', '/profiles/p1/verify-pin')).toBe(false)
  })

  test('browsing, progress, My list, playback and Live TV are allowed', () => {
    for (const [method, path] of [
      ['GET', '/setup/status'],
      ['GET', '/home'],
      ['GET', '/home/categories'],
      ['GET', '/home/categories/anime'],
      ['GET', '/movies'],
      ['GET', '/series'],
      ['GET', '/genres'],
      ['GET', '/search'],
      ['GET', '/events'],
      ['GET', '/items/m1'],
      ['GET', '/items/m1/children'],
      ['GET', '/items/m1/segments'],
      ['GET', '/images/i1'],
      ['GET', '/previews/m1.mp4'],
      ['GET', '/trickplay/s1/index.json'],
      ['GET', '/subtitles/s1/2.vtt'],
      ['GET', '/stream/s1/secret/index.m3u8'],
      ['HEAD', '/stream/s1/secret/seg-1.m4s'],
      ['HEAD', '/images/i1'],
      ['PUT', '/items/m1/progress'],
      ['POST', '/items/m1/watched'],
      ['DELETE', '/items/m1/watched'],
      ['POST', '/items/m1/hide-from-continue'],
      ['GET', '/watchlist'],
      ['GET', '/watchlist/m1'],
      ['POST', '/watchlist/m1'],
      ['DELETE', '/watchlist/m1'],
      ['POST', '/playback/sessions'],
      ['PUT', '/playback/sessions/s1/heartbeat'],
      ['POST', '/playback/sessions/s1/heartbeat'],
      ['GET', '/playback/sessions/s1/transcode'],
      ['DELETE', '/playback/sessions/s1'],
      ['PUT', '/items/m1/track-preferences'],
      ['DELETE', '/items/m1/track-preferences'],
      ['GET', '/tv/channels'],
      ['GET', '/tv/guide'],
      ['GET', '/tv/schedule'],
      ['POST', '/tv/visible-channels'],
      ['PUT', '/tv/channels/c1/favorite'],
      ['DELETE', '/tv/channels/c1/favorite'],
      ['POST', '/tv/channels/c1/sessions'],
      ['POST', '/tv/sessions/s1/heartbeat'],
      ['DELETE', '/tv/sessions/s1'],
      ['GET', '/tv/programmes/p1'],
    ] as const) {
      expect(`${method} ${path}: ${demoAllows(method, path)}`).toBe(`${method} ${path}: true`)
    }
  })

  test('a method the route does not offer is refused', () => {
    expect(demoAllows('GET', '/playback/sessions/s1/heartbeat')).toBe(false)
    expect(demoAllows('PATCH', '/items/m1/progress')).toBe(false)
    expect(demoAllows('POST', '/tv/channels/c1/favorite')).toBe(false)
    expect(demoAllows('POST', '/setup')).toBe(false)
  })

  test('administration is never allowed, whatever the path looks like', () => {
    expect(demoAllows('GET', '/admin/accounts')).toBe(false)
    expect(demoAllows('GET', '/admin/items/m1')).toBe(false)
    expect(demoAllows('POST', '/admin/assistant-tokens')).toBe(false)
    expect(demoAllows('GET', '/items/m1/../../admin/accounts')).toBe(false)
  })
})
