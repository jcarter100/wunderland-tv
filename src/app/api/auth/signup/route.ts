import { db } from '@/lib/db';
import { createSession, hashPassword, setSessionCookie } from '@/lib/auth';
import { HANDLE_RE, RESERVED, body, err, json, monoOf, str } from '@/lib/api';
import { guard } from '@/lib/guard';
import crypto from 'crypto';

export async function POST(req: Request) {
  const g = await guard(req, { limit: 'signup' });
  if (g.res) return g.res;
  const b = await body(req);
  const email = str(b.email, 200).toLowerCase();
  const password = String(b.password || '');
  const name = str(b.name, 50);
  const handle = str(b.handle, 31).replace(/^@/, '').toLowerCase();
  if (!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(email)) return err('Enter a valid email address.');
  if (!name) return err('Enter a channel name.');
  if (!HANDLE_RE.test(handle)) return err('Handle must be 3–30 characters: letters, numbers, dots, dashes or underscores.');
  if (RESERVED.includes(handle)) return err('That handle is reserved.');
  if (password.length < 8) return err('Password must be at least 8 characters.');
  if (password.length > 200) return err('Password is too long.');
  const d = db();
  if (d.prepare('SELECT 1 FROM users WHERE email = ?').get(email)) return err('An account with that email already exists.');
  if (d.prepare('SELECT 1 FROM users WHERE handle = ?').get(handle)) return err('That handle is taken.');
  const hash = await hashPassword(password);
  const tmp = 'tmp-' + crypto.randomBytes(8).toString('hex');
  const id = d.transaction(() => {
    const info = d.prepare('INSERT INTO users (ch_id, email, password_hash, name, handle, mono, banner_style) VALUES (?,?,?,?,?,?,?)')
      .run(tmp, email, hash, name, handle, monoOf(name), crypto.randomInt(0, 8));
    const uid = Number(info.lastInsertRowid);
    d.prepare('UPDATE users SET ch_id = ? WHERE id = ?').run('u' + uid, uid);
    return uid;
  })();
  const { token, expires } = createSession(id);
  await setSessionCookie(token, expires);
  return json({ ok: true });
}
