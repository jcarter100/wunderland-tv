import { db } from '@/lib/db';
import { body, err, json, toInt } from '@/lib/api';
import { guard } from '@/lib/guard';
import { commentRow, commentsFor } from '@/lib/comments';

/** Creator heart on a comment (video owner only). */
export async function POST(req: Request, ctx: { params: Promise<{ id: string }> }) {
  const g = await guard(req, { auth: true, limit: 'write' });
  if (g.res) return g.res;
  const id = toInt((await ctx.params).id);
  const c = id ? commentRow(id) : undefined;
  if (!c || c.video_owner !== g.me!.id) return err('Only the video owner can heart comments.', 403);
  db().prepare('UPDATE comments SET hearted = ? WHERE id = ?').run((await body(req)).on ? 1 : 0, c.id);
  return json({ ok: true, comments: commentsFor(c.video_id, g.me) });
}
