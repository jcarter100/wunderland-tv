import { db } from './db';
import type { SessionUser } from './auth';

type Row = { id: number; video_id: string; user_id: number; parent_id: number | null; body: string; likes: number; hearted: number; created_at: number; edited_at: number | null;
  ch_id: string; name: string; handle: string; mono: string; avatar: string | null; updated_at: number; vote: number | null };

export function commentsFor(videoId: string, me: SessionUser | null) {
  const d = db();
  const pinned = (d.prepare('SELECT pinned_comment FROM videos WHERE id = ?').get(videoId) as { pinned_comment: number | null } | undefined)?.pinned_comment ?? null;
  const rows = d
    .prepare(
      `SELECT c.*, u.ch_id, u.name, u.handle, u.mono, u.avatar, u.updated_at, cv.value AS vote FROM comments c JOIN users u ON u.id = c.user_id
       LEFT JOIN comment_votes cv ON cv.comment_id = c.id AND cv.user_id = ? WHERE c.video_id = ? ORDER BY c.created_at`
    )
    .all(me ? me.id : -1, videoId) as Row[];
  return rows.map((r) => ({
    id: String(r.id), vid: r.video_id, parent: r.parent_id ? String(r.parent_id) : null,
    author: { id: r.user_id, ch: r.ch_id, name: r.name, handle: '@' + r.handle, mono: r.mono, avatar: r.avatar ? `/media/a/${r.user_id}?v=${r.updated_at}` : null },
    text: r.body, likes: r.likes, likesShown: r.likes, ts: r.created_at, edited: !!r.edited_at, hearted: !!r.hearted, pinned: pinned === r.id, vote: r.vote || 0,
  }));
}

export function commentRow(id: number) {
  return db().prepare('SELECT c.id, c.video_id, c.user_id, c.parent_id, v.user_id AS video_owner FROM comments c JOIN videos v ON v.id = c.video_id WHERE c.id = ?').get(id) as
    | { id: number; video_id: string; user_id: number; parent_id: number | null; video_owner: number }
    | undefined;
}
