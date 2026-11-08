import { db } from '@/lib/db';
import { body, err, json, str } from '@/lib/api';
import { guard } from '@/lib/guard';
import { canSee, getPlaylistFor, getVideoRow } from '@/lib/catalog';

/** Add / remove one video: { video, on, index? } (index restores a removed item to its old position). */
export async function POST(req: Request, ctx: { params: Promise<{ id: string }> }) {
  const g = await guard(req, { auth: true, limit: 'write' });
  if (g.res) return g.res;
  const { id } = await ctx.params;
  const d = db();
  if (!d.prepare('SELECT 1 FROM playlists WHERE id = ? AND user_id = ?').get(id, g.me!.id)) return err('Playlist not found.', 404);
  const b = await body(req);
  const vid = str(b.video, 20);
  if (b.on) {
    const r = getVideoRow(vid);
    if (!r || !canSee(r, g.me)) return err('Video unavailable.', 404);
    const max = (d.prepare('SELECT MAX(position) AS m FROM playlist_items WHERE playlist_id = ?').get(id) as { m: number | null }).m ?? 0;
    let pos = max + 1;
    if (b.index !== undefined) {
      const at = d.prepare('SELECT position FROM playlist_items WHERE playlist_id = ? ORDER BY position LIMIT 1 OFFSET ?').get(id, Math.max(0, Number(b.index) || 0)) as { position: number } | undefined;
      if (at) pos = at.position - 0.5;
    }
    d.prepare('INSERT OR IGNORE INTO playlist_items (playlist_id, video_id, position) VALUES (?,?,?)').run(id, vid, pos);
  } else d.prepare('DELETE FROM playlist_items WHERE playlist_id = ? AND video_id = ?').run(id, vid);
  d.prepare('UPDATE playlists SET updated_at = ? WHERE id = ?').run(Date.now(), id);
  return json({ ok: true, playlist: getPlaylistFor(id, g.me) });
}
