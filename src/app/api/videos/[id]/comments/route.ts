import { db } from '@/lib/db';
import { body, err, json, str } from '@/lib/api';
import { guard } from '@/lib/guard';
import { getCurrentUser } from '@/lib/auth';
import { canSee, getVideoRow } from '@/lib/catalog';
import { commentsFor } from '@/lib/comments';

export const dynamic = 'force-dynamic';

export async function GET(_req: Request, ctx: { params: Promise<{ id: string }> }) {
  const { id } = await ctx.params;
  const me = await getCurrentUser();
  const r = getVideoRow(id);
  if (!r || !canSee(r, me)) return err('Video unavailable.', 404);
  return json({ comments: commentsFor(id, me) });
}

/** Post a comment or a reply (replies attach to the top-level comment). Notifies the video owner / the replied-to author. */
export async function POST(req: Request, ctx: { params: Promise<{ id: string }> }) {
  const g = await guard(req, { auth: true, limit: 'comment', why: 'Sign in to comment.' });
  if (g.res) return g.res;
  const { id } = await ctx.params;
  const r = getVideoRow(id);
  if (!r || !canSee(r, g.me)) return err('Video unavailable.', 404);
  const b = await body(req);
  const text = str(b.text, 2000);
  if (!text) return err('Write something first.');
  const d = db();
  let parent: { id: number; user_id: number; parent_id: number | null } | undefined;
  if (b.parent) {
    parent = d.prepare('SELECT id, user_id, parent_id FROM comments WHERE id = ? AND video_id = ?').get(Number(b.parent), id) as typeof parent;
    if (!parent) return err('That comment no longer exists.', 404);
    if (parent.parent_id) parent = d.prepare('SELECT id, user_id, parent_id FROM comments WHERE id = ?').get(parent.parent_id) as typeof parent;
  }
  const me = g.me!;
  const cid = d.transaction(() => {
    const info = d.prepare('INSERT INTO comments (video_id, user_id, parent_id, body, created_at) VALUES (?,?,?,?,?)').run(id, me.id, parent ? parent.id : null, text, Date.now());
    const c = Number(info.lastInsertRowid);
    const note = d.prepare('INSERT INTO notifications (user_id, kind, actor_id, video_id, comment_id) VALUES (?,?,?,?,?)');
    if (r.user_id !== me.id) note.run(r.user_id, 'comment', me.id, id, c);
    // reply target: the author of the specific comment replied to (if it isn't me or the owner who already got one)
    const target = b.parent ? (d.prepare('SELECT user_id FROM comments WHERE id = ?').get(Number(b.parent)) as { user_id: number } | undefined)?.user_id : undefined;
    if (target && target !== me.id && target !== r.user_id) note.run(target, 'reply', me.id, id, c);
    return c;
  })();
  return json({ ok: true, id: String(cid), comments: commentsFor(id, me) });
}
