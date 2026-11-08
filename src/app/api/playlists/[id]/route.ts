import { db } from '@/lib/db';
import { body, err, json, str, vis } from '@/lib/api';
import { guard } from '@/lib/guard';
import { getCurrentUser } from '@/lib/auth';
import { getChannelByChId, getPlaylistFor, getVideoRow, videoOut } from '@/lib/catalog';

export const dynamic = 'force-dynamic';

const own = (id: string, uid: number) => !!db().prepare('SELECT 1 FROM playlists WHERE id = ? AND user_id = ?').get(id, uid);

/** A playlist (public/unlisted for anyone with the link, private for its owner) with its videos and owner channel. */
export async function GET(_req: Request, ctx: { params: Promise<{ id: string }> }) {
  const { id } = await ctx.params;
  const me = await getCurrentUser();
  const pl = getPlaylistFor(id, me);
  if (!pl) return err('Playlist unavailable.', 404);
  return json({ playlist: pl, channel: getChannelByChId(pl.ch), videos: pl.items.map((v) => videoOut(getVideoRow(v)!, me)) });
}

/** Edit ({ name, desc, vis }) and/or reorder ({ items: [ids] } replaces the order; ids not already in it are ignored). */
export async function PATCH(req: Request, ctx: { params: Promise<{ id: string }> }) {
  const g = await guard(req, { auth: true, limit: 'write' });
  if (g.res) return g.res;
  const { id } = await ctx.params;
  if (!own(id, g.me!.id)) return err('Playlist not found.', 404);
  const b = await body(req);
  const d = db();
  d.transaction(() => {
    const cur = d.prepare('SELECT name, description, visibility FROM playlists WHERE id = ?').get(id) as { name: string; description: string; visibility: string };
    const name = b.name !== undefined ? str(b.name, 150) || cur.name : cur.name;
    d.prepare('UPDATE playlists SET name = ?, description = ?, visibility = ?, updated_at = ? WHERE id = ?')
      .run(name, b.desc !== undefined ? str(b.desc, 5000) : cur.description, vis(b.vis, cur.visibility as 'private'), Date.now(), id);
    if (Array.isArray(b.items)) {
      const have = new Set((d.prepare('SELECT video_id FROM playlist_items WHERE playlist_id = ?').all(id) as { video_id: string }[]).map((x) => x.video_id));
      const keep = b.items.map((x: unknown) => str(x, 20)).filter((x: string) => have.has(x));
      d.prepare('DELETE FROM playlist_items WHERE playlist_id = ?').run(id);
      const ins = d.prepare('INSERT OR IGNORE INTO playlist_items (playlist_id, video_id, position) VALUES (?,?,?)');
      keep.forEach((v: string, i: number) => ins.run(id, v, i + 1));
    }
  })();
  return json({ ok: true, playlist: getPlaylistFor(id, g.me) });
}

export async function DELETE(req: Request, ctx: { params: Promise<{ id: string }> }) {
  const g = await guard(req, { auth: true, limit: 'write' });
  if (g.res) return g.res;
  const { id } = await ctx.params;
  if (!own(id, g.me!.id)) return err('Playlist not found.', 404);
  db().prepare('DELETE FROM playlists WHERE id = ?').run(id);
  return json({ ok: true });
}
