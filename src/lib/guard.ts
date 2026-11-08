import { getCurrentUser, type SessionUser } from './auth';
import { err } from './api';
import { crossOrigin } from './origin';
import { rateLimit, type LIMITS } from './ratelimit';

type Opts = { auth?: boolean; limit?: keyof typeof LIMITS; why?: string };
/**
 * Common preamble for API handlers: same-origin check for writes, session lookup, rate limit (per user, else per IP).
 * Returns either { me } or { res } (an error response to return as-is).
 */
export async function guard(req: Request, opts: Opts = {}): Promise<{ me: SessionUser | null; res?: undefined } | { me?: undefined; res: Response }> {
  if (crossOrigin(req)) return { res: err('Cross-origin request blocked.', 403) };
  const me = await getCurrentUser();
  if (opts.auth && !me) return { res: err(opts.why || 'Sign in to do that.', 401) };
  if (opts.limit) {
    const limited = rateLimit(req, opts.limit, me ? `u${me.id}` : undefined);
    if (limited) return { res: limited };
  }
  return { me };
}
export const isAdmin = (me: SessionUser | null) => me?.role === 'admin';
