import { db } from '@/lib/db';
import { body, err, json, str, toInt } from '@/lib/api';
import { guard, isAdmin } from '@/lib/guard';
import { commentRow, commentsFor } from '@/lib/comments';

/** Edit your own comment. */
export async function PATCH(req: Request, ctx: { params: Promise<{ id: string }> }) {
  const g = await guard(req, { auth: true, limit: 'comment' });
  if (g.res) return g.res;
  const id = toInt((await ctx.params).id);
  const c = id ? commentRow(id) : undefined;
  if (!c || c.user_id !== g.me!.id) return err('Comment not found.', 404);
  const text = str((await body(req)).text, 2000);
  if (!text) return err('Write something first.');
  db().prepare('UPDATE comments SET body = ?, edited_at = ? WHERE id = ?').run(text, Date.now(), c.id);
  return json({ ok: true, comments: commentsFor(c.video_id, g.me) });
}

/** Delete a comment (and its replies): its author, the video owner, or an admin. */
export async function DELETE(req: Request, ctx: { params: Promise<{ id: string }> }) {
  const g = await guard(req, { auth: true, limit: 'write' });
  if (g.res) return g.res;
  const id = toInt((await ctx.params).id);
  const c = id ? commentRow(id) : undefined;
  if (!c || (c.user_id !== g.me!.id && c.video_owner !== g.me!.id && !isAdmin(g.me!))) return err('Comment not found.', 404);
  const d = db();
  d.transaction(() => {
    d.prepare('UPDATE videos SET pinned_comment = NULL WHERE id = ? AND pinned_comment = ?').run(c.video_id, c.id);
    d.prepare('DELETE FROM comments WHERE id = ?').run(c.id);
  })();
  return json({ ok: true, comments: commentsFor(c.video_id, g.me) });
}
