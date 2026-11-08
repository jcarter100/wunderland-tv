import { db } from '@/lib/db';
import { CATEGORIES, body, err, json, str, vis } from '@/lib/api';
import { guard, isAdmin } from '@/lib/guard';
import { getCurrentUser } from '@/lib/auth';
import { removeFile, saveImage } from '@/lib/files';
import { canSee, getChannelByChId, getVideoRow, notifyUpload, videoOut } from '@/lib/catalog';
import { deleteVideo } from '@/lib/uploads';

export const dynamic = 'force-dynamic';

export async function GET(_req: Request, ctx: { params: Promise<{ id: string }> }) {
  const { id } = await ctx.params;
  const me = await getCurrentUser();
  const r = getVideoRow(id);
  if (!r || !canSee(r, me)) return err('Video unavailable.', 404);
  return json({ video: videoOut(r, me), channel: getChannelByChId(r.ch_id) });
}

/** Studio: edit details (owner only). */
export async function PATCH(req: Request, ctx: { params: Promise<{ id: string }> }) {
  const g = await guard(req, { auth: true, limit: 'write' });
  if (g.res) return g.res;
  const { id } = await ctx.params;
  const r = getVideoRow(id);
  if (!r || r.user_id !== g.me!.id) return err('Video not found.', 404);
  const b = await body(req);
  const title = b.title !== undefined ? str(b.title, 100) : r.title;
  if (!title) return err('A title is required.');
  const tags = b.tags !== undefined ? (Array.isArray(b.tags) ? b.tags : String(b.tags).split(',')).map((t: unknown) => str(t, 40).toLowerCase()).filter(Boolean).slice(0, 15) : JSON.parse(r.tags);
  let thumb = r.thumb;
  if (b.thumb && b.thumb !== 'keep') {
    try { thumb = saveImage('thumbs', b.thumb); } catch (e) { return err((e as Error).message); }
  }
  db().prepare('UPDATE videos SET title = ?, description = ?, category = ?, tags = ?, visibility = ?, is_short = ?, thumb = ?, updated_at = ? WHERE id = ?').run(
    title, b.desc !== undefined ? str(b.desc, 5000) : r.description, b.cat !== undefined && CATEGORIES.includes(String(b.cat)) ? String(b.cat) : r.category,
    JSON.stringify(tags), vis(b.visibility, r.visibility as 'public'), b.short !== undefined ? (b.short ? 1 : 0) : r.is_short, thumb, Date.now(), id
  );
  if (thumb !== r.thumb) removeFile('thumbs', r.thumb);
  notifyUpload(id);
  return json({ ok: true, video: videoOut(getVideoRow(id)!, g.me!) });
}

/** Delete a video and its files: the owner, or an admin. */
export async function DELETE(req: Request, ctx: { params: Promise<{ id: string }> }) {
  const g = await guard(req, { auth: true, limit: 'write' });
  if (g.res) return g.res;
  const { id } = await ctx.params;
  const r = getVideoRow(id);
  if (!r || (r.user_id !== g.me!.id && !isAdmin(g.me!))) return err('Video not found.', 404);
  deleteVideo(id);
  return json({ ok: true });
}
