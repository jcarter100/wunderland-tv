import { db } from '@/lib/db';
import { destroySession, verifyPassword } from '@/lib/auth';
import { HANDLE_RE, RESERVED, body, err, json, monoOf, str } from '@/lib/api';
import { guard } from '@/lib/guard';
import { removeFile, saveImage } from '@/lib/files';
import { deleteAccount } from '@/lib/uploads';
import { getChannelByChId } from '@/lib/catalog';

/** Edit your channel: name, handle, about, location, avatar / banner (data URLs; null removes). */
export async function PATCH(req: Request) {
  const g = await guard(req, { auth: true, limit: 'profile' });
  if (g.res) return g.res;
  const me = g.me!;
  const b = await body(req);
  const d = db();
  const cur = d.prepare('SELECT name, handle, about, location, avatar, banner FROM users WHERE id = ?').get(me.id) as { name: string; handle: string; about: string; location: string; avatar: string | null; banner: string | null };
  const next = { ...cur };
  if (b.name !== undefined) { next.name = str(b.name, 50); if (!next.name) return err('Channel name can’t be empty.'); }
  if (b.handle !== undefined) {
    const h = str(b.handle, 31).replace(/^@/, '').toLowerCase();
    if (!HANDLE_RE.test(h)) return err('Handle must be 3–30 characters: letters, numbers, dots, dashes or underscores.');
    if (h !== cur.handle.toLowerCase()) {
      if (RESERVED.includes(h)) return err('That handle is reserved.');
      if (d.prepare('SELECT 1 FROM users WHERE handle = ? AND id != ?').get(h, me.id)) return err('That handle is taken.');
    }
    next.handle = h;
  }
  if (b.about !== undefined) next.about = str(b.about, 1000);
  if (b.location !== undefined) next.location = str(b.location, 80);
  const oldFiles: [('avatars' | 'banners'), string | null][] = [];
  try {
    if (b.avatar !== undefined) { oldFiles.push(['avatars', cur.avatar]); next.avatar = b.avatar ? saveImage('avatars', b.avatar) : null; }
    if (b.banner !== undefined) { oldFiles.push(['banners', cur.banner]); next.banner = b.banner ? saveImage('banners', b.banner) : null; }
  } catch (e) {
    return err((e as Error).message);
  }
  d.prepare('UPDATE users SET name = ?, handle = ?, mono = ?, about = ?, location = ?, avatar = ?, banner = ?, updated_at = ? WHERE id = ?')
    .run(next.name, next.handle, monoOf(next.name), next.about, next.location, next.avatar, next.banner, Date.now(), me.id);
  for (const [f, n] of oldFiles) removeFile(f, n);
  return json({ ok: true, channel: getChannelByChId(me.chId) });
}

/** Delete your account, channel, videos (files included), comments, playlists and history. Requires the password. */
export async function DELETE(req: Request) {
  const g = await guard(req, { auth: true, limit: 'profile' });
  if (g.res) return g.res;
  const b = await body(req);
  const row = db().prepare('SELECT password_hash FROM users WHERE id = ?').get(g.me!.id) as { password_hash: string };
  if (!(await verifyPassword(String(b.password || ''), row.password_hash))) return err('That password is not correct.', 403);
  await destroySession();
  deleteAccount(g.me!.id);
  return json({ ok: true });
}
