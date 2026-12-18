/**
 * The read-only demo account (§30.4): what a request authenticated as the demo account may do.
 * Everything not listed here is refused with 403 `demo/read_only`, so a new route is refused by
 * default; a new public or viewer route has to be added here on purpose.
 *
 * `path` is relative to `/api/v1`. A `HEAD` is its `GET`'s metadata and follows it.
 */
export const demoAllowedRoutes: { method: string; path: RegExp }[] = [
  // The session itself. Listing the account's devices is not a viewer action: it would show the
  // other visitors' devices.
  { method: 'POST', path: /^\/auth\/(login|logout|demo)$/ },
  { method: 'GET', path: /^\/auth\/me$/ },
  { method: 'POST', path: /^\/auth\/pairings\/claim$/ },
  { method: 'GET', path: /^\/invitations\/[^/]+$/ },
  { method: 'POST', path: /^\/invitations\/[^/]+\/accept$/ },
  // Picking a profile, the PIN included; reading the list.
  { method: 'GET', path: /^\/profiles$/ },
  { method: 'POST', path: /^\/profiles\/[^/]+\/select$/ },
  // The product being demoed: browsing, progress, My list, playback, Live TV.
  {
    method: 'GET',
    path: /^\/(setup\/status|home|home\/categories|movies|series|genres|search|events)$/,
  },
  { method: 'GET', path: /^\/(home\/categories|items)\/[^/]+(\/(children|segments))?$/ },
  { method: 'GET', path: /^\/(images|previews|trickplay|subtitles|stream)\/.+$/ },
  { method: 'PUT', path: /^\/items\/[^/]+\/(progress|track-preferences)$/ },
  { method: 'DELETE', path: /^\/items\/[^/]+\/(watched|track-preferences)$/ },
  { method: 'POST', path: /^\/items\/[^/]+\/(watched|hide-from-continue)$/ },
  { method: 'GET', path: /^\/watchlist(\/[^/]+)?$/ },
  { method: 'POST', path: /^\/watchlist\/[^/]+$/ },
  { method: 'DELETE', path: /^\/watchlist\/[^/]+$/ },
  { method: 'POST', path: /^\/playback\/sessions$/ },
  { method: 'PUT', path: /^\/playback\/sessions\/[^/]+\/heartbeat$/ },
  { method: 'POST', path: /^\/playback\/sessions\/[^/]+\/heartbeat$/ },
  { method: 'GET', path: /^\/playback\/sessions\/[^/]+\/transcode$/ },
  { method: 'DELETE', path: /^\/playback\/sessions\/[^/]+$/ },
  { method: 'GET', path: /^\/tv\/.+$/ },
  {
    method: 'POST',
    path: /^\/tv\/(visible-channels|channels\/[^/]+\/sessions|sessions\/[^/]+\/heartbeat)$/,
  },
  { method: 'PUT', path: /^\/tv\/channels\/[^/]+\/favorite$/ },
  { method: 'DELETE', path: /^\/tv\/(channels\/[^/]+\/favorite|sessions\/[^/]+)$/ },
]

export const demoAllows = (method: string, path: string): boolean => {
  const verb = method === 'HEAD' ? 'GET' : method
  return demoAllowedRoutes.some((route) => route.method === verb && route.path.test(path))
}
