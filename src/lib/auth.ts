import { cookies } from 'next/headers';
import crypto from 'crypto';
import bcrypt from 'bcryptjs';
import { db } from './db';
import { hmac, sha256 } from './secret';

export const SESSION_COOKIE = 'wt_session';
export const ANON_COOKIE = 'wt_anon';
const SESSION_DAYS = 30;

export interface SessionUser {
  id: number;
  chId: string;
  name: string;
  handle: string;
  mono: string;
  email: string;
  role: 'user' | 'admin';
  avatar: string | null;
  historyPaused: boolean;
  searches: string[];
  createdAt: number;
}

export const hashPassword = (pw: string) => bcrypt.hash(pw, 10);
export const verifyPassword = (pw: string, hash: string) => bcrypt.compare(pw, hash);
/** A bcrypt hash of 32 random bytes: a valid hash nobody knows the password for (seeded channels). */
export const unusableHash = () => bcrypt.hashSync(crypto.randomBytes(32).toString('hex'), 10);

/** Cookie value = `<random token>.<HMAC(SESSION_SECRET, token)>`; the DB only stores sha256(token). */
export function createSession(userId: number) {
  const token = crypto.randomBytes(32).toString('base64url');
  const expires = Math.floor(Date.now() / 1000) + SESSION_DAYS * 86400;
  const d = db();
  d.prepare('DELETE FROM sessions WHERE expires_at <= unixepoch()').run();
  d.prepare('INSERT INTO sessions (token, user_id, expires_at) VALUES (?,?,?)').run(sha256(token), userId, expires);
  return { token: `${token}.${hmac(token)}`, expires };
}

/** Returns the DB key (sha256 of the token) if the cookie's signature is valid, else null. */
export function verifySigned(value: string | undefined): string | null {
  if (!value) return null;
  const [token, sig] = value.split('.');
  if (!token || !sig) return null;
  const expected = Buffer.from(hmac(token));
  const given = Buffer.from(sig);
  if (expected.length !== given.length || !crypto.timingSafeEqual(expected, given)) return null;
  return sha256(token);
}

export function cookieSecure() {
  if (process.env.COOKIE_SECURE === 'false') return false;
  if (process.env.COOKIE_SECURE === 'true') return true;
  return process.env.NODE_ENV === 'production';
}

export async function setSessionCookie(token: string, expires: number) {
  const c = await cookies();
  c.set(SESSION_COOKIE, token, { httpOnly: true, sameSite: 'lax', path: '/', secure: cookieSecure(), expires: new Date(expires * 1000) });
}

export async function destroySession() {
  const c = await cookies();
  const key = verifySigned(c.get(SESSION_COOKIE)?.value);
  if (key) db().prepare('DELETE FROM sessions WHERE token = ?').run(key);
  c.delete(SESSION_COOKIE);
}

type Row = { id: number; ch_id: string; name: string; handle: string; mono: string; email: string; role: string; avatar: string | null; history_paused: number; searches: string; created_at: number; updated_at: number };

export async function getCurrentUser(): Promise<SessionUser | null> {
  const c = await cookies();
  const t = verifySigned(c.get(SESSION_COOKIE)?.value);
  if (!t) return null;
  const row = db()
    .prepare(
      `SELECT u.id, u.ch_id, u.name, u.handle, u.mono, u.email, u.role, u.avatar, u.history_paused, u.searches, u.created_at, u.updated_at
       FROM sessions s JOIN users u ON u.id = s.user_id WHERE s.token = ? AND s.expires_at > unixepoch() AND u.email IS NOT NULL`
    )
    .get(t) as Row | undefined;
  if (!row) return null;
  let searches: string[] = [];
  try { searches = JSON.parse(row.searches); } catch { /* ignore */ }
  return {
    id: row.id, chId: row.ch_id, name: row.name, handle: '@' + row.handle, mono: row.mono, email: row.email,
    role: row.role === 'admin' ? 'admin' : 'user', avatar: row.avatar ? `/media/a/${row.id}?v=${row.updated_at}` : null,
    historyPaused: !!row.history_paused, searches, createdAt: row.created_at,
  };
}

/** Stable per-visitor key for view de-duplication: the user id when signed in, else a signed anonymous cookie. */
export async function viewerKey(user: SessionUser | null): Promise<string> {
  if (user) return 'u' + user.id;
  const c = await cookies();
  const k = verifySigned(c.get(ANON_COOKIE)?.value);
  if (k) return 'a' + k.slice(0, 32);
  const token = crypto.randomBytes(18).toString('base64url');
  c.set(ANON_COOKIE, `${token}.${hmac(token)}`, { httpOnly: true, sameSite: 'lax', path: '/', secure: cookieSecure(), maxAge: 365 * 86400 });
  return 'a' + sha256(token).slice(0, 32);
}
