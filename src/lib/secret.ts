import crypto from 'crypto';

const DEV_FALLBACK = 'dev-only-insecure-session-secret-do-not-use-in-production';

export function assertSessionSecret() {
  const s = process.env.SESSION_SECRET;
  if (process.env.NODE_ENV === 'production') {
    if (!s) throw new Error('SESSION_SECRET is not set. Generate one with `openssl rand -hex 32` and set it in the environment.');
    if (s.length < 32) throw new Error('SESSION_SECRET must be at least 32 characters long.');
  } else if (!s) {
    console.warn('[auth] SESSION_SECRET not set — using an insecure development fallback.');
  }
}

export function sessionSecret(): string {
  const s = process.env.SESSION_SECRET;
  if (!s) {
    if (process.env.NODE_ENV === 'production') throw new Error('SESSION_SECRET is not set');
    return DEV_FALLBACK;
  }
  return s;
}

export const hmac = (value: string) => crypto.createHmac('sha256', sessionSecret()).update(value).digest('base64url');
export const sha256 = (value: string) => crypto.createHash('sha256').update(value).digest('hex');
