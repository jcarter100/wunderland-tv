import { db } from '@/lib/db';
import { body, err, json, toInt } from '@/lib/api';
import { guard } from '@/lib/guard';
import { commentRow, commentsFor } from '@/lib/comments';

/** Pin / unpin a top-level comment on your own video. */
export async function POST(req: Request, ctx: { params: Promise<{ id: string }> }) {
  const g = await guard(req, { auth: true, limit: 'write' });
  if (g.res) return g.res;
  const id = toInt((await ctx.params).id);
  const c = id ? commentRow(id) : undefined;
  if (!c || c.video_owner !== g.me!.id) return err('Only the video owner can pin comments.', 403);
  if (c.parent_id) return err('Replies can’t be pinned.');
  const on = !!(await body(req)).on;
  db().prepare('UPDATE videos SET pinned_comment = ? WHERE id = ?').run(on ? c.id : null, c.video_id);
  return json({ ok: true, comments: commentsFor(c.video_id, g.me) });
}
