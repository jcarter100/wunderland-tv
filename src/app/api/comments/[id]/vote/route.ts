import { db } from '@/lib/db';
import { body, err, json, toInt } from '@/lib/api';
import { guard } from '@/lib/guard';
import { commentRow, commentsFor } from '@/lib/comments';

/** Like (1) / dislike (-1) / clear (0) a comment. Only likes are counted publicly. */
export async function POST(req: Request, ctx: { params: Promise<{ id: string }> }) {
  const g = await guard(req, { auth: true, limit: 'write', why: 'Sign in to rate comments.' });
  if (g.res) return g.res;
  const id = toInt((await ctx.params).id);
  const c = id ? commentRow(id) : undefined;
  if (!c) return err('Comment not found.', 404);
  const value = Number((await body(req)).value);
  if (![1, -1, 0].includes(value)) return err('Bad vote.');
  const d = db();
  d.transaction(() => {
    const prev = (d.prepare('SELECT value FROM comment_votes WHERE user_id = ? AND comment_id = ?').get(g.me!.id, c.id) as { value: number } | undefined)?.value || 0;
    if (prev === value) return;
    if (prev === 1) d.prepare('UPDATE comments SET likes = likes - 1 WHERE id = ?').run(c.id);
    if (value === 1) d.prepare('UPDATE comments SET likes = likes + 1 WHERE id = ?').run(c.id);
    if (value) d.prepare('INSERT INTO comment_votes (user_id, comment_id, value) VALUES (?,?,?) ON CONFLICT(user_id, comment_id) DO UPDATE SET value = excluded.value').run(g.me!.id, c.id, value);
    else d.prepare('DELETE FROM comment_votes WHERE user_id = ? AND comment_id = ?').run(g.me!.id, c.id);
  })();
  return json({ ok: true, comments: commentsFor(c.video_id, g.me) });
}
