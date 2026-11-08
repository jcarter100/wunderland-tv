import crypto from 'crypto';
import { db } from '@/lib/db';
import { body, err, json, str, vis } from '@/lib/api';
import { guard } from '@/lib/guard';
import { canSee, getPlaylistFor, getVideoRow } from '@/lib/catalog';

/** Create a playlist ({ name, desc, vis, items? }). */
export async function POST(req: Request) {
  const g = await guard(req, { auth: true, limit: 'write', why: 'Sign in to create playlists.' });
  if (g.res) return g.res;
  const b = await body(req);
  const name = str(b.name, 150);
  if (!name) return err('Give the playlist a title.');
  const d = db();
  if ((d.prepare('SELECT COUNT(*) AS n FROM playlists WHERE user_id = ?').get(g.me!.id) as { n: number }).n >= 200) return err('You have reached the playlist limit (200).');
  const id = 'PL' + crypto.randomBytes(9).toString('base64url');
  d.transaction(() => {
    d.prepare('INSERT INTO playlists (id, user_id, name, description, visibility) VALUES (?,?,?,?,?)').run(id, g.me!.id, name, str(b.desc, 5000), vis(b.vis, 'private'));
    const ins = d.prepare('INSERT OR IGNORE INTO playlist_items (playlist_id, video_id, position) VALUES (?,?,?)');
    (Array.isArray(b.items) ? b.items : []).slice(0, 500).forEach((v: unknown, i: number) => { const r = getVideoRow(str(v, 20)); if (r && canSee(r, g.me)) ins.run(id, r.id, i + 1); });
  })();
  return json({ ok: true, playlist: getPlaylistFor(id, g.me) });
}
