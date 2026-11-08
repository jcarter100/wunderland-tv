/**
 * Same-origin check for state-changing requests (CSRF defence in depth; session cookies are also SameSite=Lax + httpOnly).
 * Browsers always send Origin on cross-site POST/PUT/PATCH/DELETE; Sec-Fetch-Site covers the rest.
 */
export function crossOrigin(req: Request): boolean {
  if (['GET', 'HEAD', 'OPTIONS'].includes(req.method)) return false;
  const site = req.headers.get('sec-fetch-site');
  if (site && site !== 'same-origin' && site !== 'none') return true;
  const origin = req.headers.get('origin');
  if (!origin) return false; // non-browser clients (curl etc.) — they still need a valid session cookie
  const host = req.headers.get('x-forwarded-host') || req.headers.get('host');
  try {
    return !host || new URL(origin).host !== host;
  } catch {
    return true;
  }
}
