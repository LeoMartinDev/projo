/** §20: 10 login attempts per 15 minutes, per IP and per username. */
export const loginRateLimit = { limit: 10, windowMs: 15 * 60_000 }

export const loginRateLimitKeys = ({ ip, username }: { ip: string; username: string }) => ({
  ip: `login:ip:${ip}`,
  username: `login:user:${username.toLowerCase()}`,
})
