import { db } from '@/lib/db';
import { body, err, json } from '@/lib/api';
import { guard } from '@/lib/guard';
import { canSee, getVideoRow } from '@/lib/catalog';

/** Like (1), dislike (-1) or clear (0). Counters on the video row are kept in sync inside one transaction. */
export async function POST(req: Request, ctx: { params: Promise<{ id: string }> }) {
  const g = await guard(req, { auth: true, limit: 'write', why: 'Sign in to rate videos.' });
  if (g.res) return g.res;
  const { id } = await ctx.params;
  const r = getVideoRow(id);
  if (!r || !canSee(r, g.me)) return err('Video unavailable.', 404);
  const value = Number((await body(req)).value);
  if (![1, -1, 0].includes(value)) return err('Bad rating.');
  const d = db();
  d.transaction(() => {
    const prev = (d.prepare('SELECT value FROM ratings WHERE user_id = ? AND video_id = ?').get(g.me!.id, id) as { value: number } | undefined)?.value || 0;
    if (prev === value) return;
    if (prev) d.prepare(`UPDATE videos SET ${prev === 1 ? 'likes = likes - 1' : 'dislikes = dislikes - 1'} WHERE id = ?`).run(id);
    if (value) {
      d.prepare('INSERT INTO ratings (user_id, video_id, value, created_at) VALUES (?,?,?,?) ON CONFLICT(user_id, video_id) DO UPDATE SET value = excluded.value, created_at = excluded.created_at').run(g.me!.id, id, value, Date.now());
      d.prepare(`UPDATE videos SET ${value === 1 ? 'likes = likes + 1' : 'dislikes = dislikes + 1'} WHERE id = ?`).run(id);
    } else d.prepare('DELETE FROM ratings WHERE user_id = ? AND video_id = ?').run(g.me!.id, id);
  })();
  const c = d.prepare('SELECT likes, dislikes FROM videos WHERE id = ?').get(id) as { likes: number; dislikes: number };
  return json({ ok: true, value, likes: c.likes, dislikes: c.dislikes });
}
