import { db } from '@/lib/db';
import { createSession, setSessionCookie, verifyPassword } from '@/lib/auth';
import { body, err, json, str } from '@/lib/api';
import { guard } from '@/lib/guard';
import { rateLimit } from '@/lib/ratelimit';
import bcrypt from 'bcryptjs';

// Constant-time-ish failure path: compare against a dummy hash when the account doesn't exist.
const DUMMY = bcrypt.hashSync('not-a-real-password', 10);

export async function POST(req: Request) {
  const g = await guard(req, { limit: 'login' });
  if (g.res) return g.res;
  const b = await body(req);
  const email = str(b.email, 200).toLowerCase();
  const password = String(b.password || '').slice(0, 200);
  const limited = rateLimit(req, 'loginId', `id:${email}`);
  if (limited) return limited;
  const u = db().prepare('SELECT id, password_hash FROM users WHERE email = ?').get(email) as { id: number; password_hash: string } | undefined;
  const ok = await verifyPassword(password, u ? u.password_hash : DUMMY);
  if (!u || !ok) return err('Wrong email or password.', 401);
  const { token, expires } = createSession(u.id);
  await setSessionCookie(token, expires);
  return json({ ok: true });
}
