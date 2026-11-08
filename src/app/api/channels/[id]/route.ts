import { db } from '@/lib/db';
import { err, json } from '@/lib/api';
import { guard, isAdmin } from '@/lib/guard';
import { getCurrentUser } from '@/lib/auth';
import { PL_SELECT, VIDEO_SELECT, getChannelByChId, playlistOut, userIdOfCh, videoOut, type VideoRow } from '@/lib/catalog';
import { deleteAccount } from '@/lib/uploads';

export const dynamic = 'force-dynamic';

/** A channel with its visible videos and public playlists (used for channels not in the bootstrap payload). */
export async function GET(_req: Request, ctx: { params: Promise<{ id: string }> }) {
  const { id } = await ctx.params;
  const me = await getCurrentUser();
  const ch = getChannelByChId(id);
  if (!ch) return err('Channel not found.', 404);
  const d = db();
  const videos = (d.prepare(`${VIDEO_SELECT} WHERE v.user_id = ? AND v.status = 'ready' ORDER BY v.published_at DESC`).all(ch.accountId) as VideoRow[])
    .filter((r) => r.visibility === 'public' || (!!me && me.id === r.user_id))
    .map((r) => videoOut(r, me));
  const playlists = (d.prepare(`${PL_SELECT} WHERE p.user_id = ? AND (p.visibility = 'public' OR p.user_id = ?)`).all(ch.accountId, me ? me.id : -1) as Parameters<typeof playlistOut>[0][]).map((p) => playlistOut(p, me));
  return json({ channel: ch, videos, playlists });
}

/** Admin: delete a channel (the account behind it, all its videos and files). */
export async function DELETE(req: Request, ctx: { params: Promise<{ id: string }> }) {
  const g = await guard(req, { auth: true, limit: 'write' });
  if (g.res) return g.res;
  if (!isAdmin(g.me!)) return err('Admins only.', 403);
  const { id } = await ctx.params;
  const uid = userIdOfCh(id);
  if (!uid) return err('Channel not found.', 404);
  if (uid === g.me!.id) return err('Use account deletion in Settings to delete your own channel.');
  deleteAccount(uid);
  return json({ ok: true });
}
