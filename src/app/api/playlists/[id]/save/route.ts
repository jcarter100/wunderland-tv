import { db } from '@/lib/db';
import { body, err, json } from '@/lib/api';
import { guard } from '@/lib/guard';
import { getPlaylistFor } from '@/lib/catalog';

/** Save someone else's (public/unlisted) playlist to your library: { on }. */
export async function POST(req: Request, ctx: { params: Promise<{ id: string }> }) {
  const g = await guard(req, { auth: true, limit: 'write' });
  if (g.res) return g.res;
  const { id } = await ctx.params;
  const pl = getPlaylistFor(id, g.me);
  if (!pl) return err('Playlist unavailable.', 404);
  if ((await body(req)).on) db().prepare('INSERT OR IGNORE INTO saved_playlists (user_id, playlist_id) VALUES (?,?)').run(g.me!.id, id);
  else db().prepare('DELETE FROM saved_playlists WHERE user_id = ? AND playlist_id = ?').run(g.me!.id, id);
  return json({ ok: true });
}
