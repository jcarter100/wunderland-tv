import { db } from './db';
import type { SessionUser } from './auth';

export const esc = (s: unknown) =>
  String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]!);
const parse = <T>(s: string, fb: T): T => { try { return JSON.parse(s) as T; } catch { return fb; } };
const PLACEHOLDER = '/assets/thumb-placeholder.svg';

export type VideoRow = {
  id: string; user_id: number; ch_id: string; title: string; description: string; category: string; tags: string; visibility: string;
  is_short: number; duration: number; width: number; height: number; status: string; thumb: string | null; views: number; likes: number;
  dislikes: number; created_at: number; published_at: number | null; updated_at: number; file_name: string; bytes: number; ncomments: number; pinned_comment: number | null; file: string | null; mime: string | null; ext_url: string | null; start_at: number; captions: string | null; seed_thumb: string | null; is_seed: number;
};
export const VIDEO_SELECT = `SELECT v.*, u.ch_id, (SELECT COUNT(*) FROM comments c WHERE c.video_id = v.id) AS ncomments FROM videos v JOIN users u ON u.id = v.user_id`;

export function videoOut(r: VideoRow, me: SessionUser | null) {
  const thumb = r.thumb ? `/media/t/${r.id}?v=${r.updated_at}` : r.seed_thumb ? `/assets/thumbs/${r.seed_thumb}.jpg` : PLACEHOLDER;
  const own = !!me && me.id === r.user_id;
  return {
    id: r.id, ch: r.ch_id, owner: r.user_id, title: r.title, desc: r.description, cat: r.category, tags: parse<string[]>(r.tags, []),
    visibility: r.visibility, short: !!r.is_short, duration: r.duration, width: r.width, height: r.height,
    url: r.ext_url || `/media/v/${r.id}`, thumb, thumbV: r.seed_thumb && !r.thumb ? `/assets/thumbs/${r.seed_thumb.replace(/-b$/, '')}-v.jpg` : thumb,
    ...(r.start_at ? { start: r.start_at } : {}), ...(r.captions ? { captions: r.captions } : {}), ...(r.is_seed ? { seed: true } : {}), published: r.published_at || r.created_at, views: r.views, likes: r.likes, dislikes: r.dislikes,
    comments: r.ncomments, ...(own ? { fileName: r.file_name, size: r.bytes } : {}),
  };
}
export type VideoOut = ReturnType<typeof videoOut>;

/** Can `me` watch this (ready) video? Public and unlisted: anyone with the link. Private: owner and admins. */
export const canSee = (r: { visibility: string; user_id: number; status: string }, me: SessionUser | null) =>
  r.status === 'ready' && (r.visibility !== 'private' || (!!me && (me.id === r.user_id || me.role === 'admin')));

export function getVideoRow(id: string): VideoRow | undefined {
  return db().prepare(`${VIDEO_SELECT} WHERE v.id = ?`).get(id) as VideoRow | undefined;
}

type UserRow = {
  id: number; ch_id: string; name: string; handle: string; mono: string; about: string; location: string; links: string; verified: number;
  banner_style: number; avatar: string | null; banner: string | null; base_subs: number; is_seed: number; created_at: number; updated_at: number; nsubs: number; nvideos: number;
};
export const CHANNEL_SELECT = `SELECT u.id, u.ch_id, u.name, u.handle, u.mono, u.about, u.location, u.links, u.verified, u.banner_style, u.avatar, u.banner, u.base_subs, u.is_seed, u.created_at, u.updated_at,
  (SELECT COUNT(*) FROM subscriptions s WHERE s.channel_id = u.id) AS nsubs,
  (SELECT COUNT(*) FROM videos v WHERE v.user_id = u.id AND v.status = 'ready' AND v.visibility = 'public') AS nvideos FROM users u`;

export function channelOut(r: UserRow) {
  return {
    id: r.ch_id, accountId: r.id, name: r.name, handle: '@' + r.handle, mono: r.mono, subs: r.base_subs + r.nsubs,
    joined: new Date(r.created_at).toISOString().slice(0, 10), location: r.location, verified: !!r.verified, banner: r.banner_style,
    avatar: r.avatar ? `/media/a/${r.id}?v=${r.updated_at}` : null, bannerImg: r.banner ? `/media/b/${r.id}?v=${r.updated_at}` : null,
    desc: r.about, links: parse<string[]>(r.links, []), seed: !!r.is_seed, videoCount: r.nvideos,
  };
}
export type ChannelOut = ReturnType<typeof channelOut>;
export function getChannelByChId(chId: string) {
  const r = db().prepare(`${CHANNEL_SELECT} WHERE u.ch_id = ?`).get(chId) as UserRow | undefined;
  return r ? channelOut(r) : null;
}
export const userIdOfCh = (chId: string) => (db().prepare('SELECT id FROM users WHERE ch_id = ?').get(chId) as { id: number } | undefined)?.id ?? null;

type PlRow = { id: string; user_id: number; ch_id: string; name: string; description: string; visibility: string; created_at: number; updated_at: number };
export function playlistOut(p: PlRow, me: SessionUser | null) {
  const d = db();
  const items = (d.prepare('SELECT pi.video_id AS id, v.visibility, v.user_id, v.status FROM playlist_items pi JOIN videos v ON v.id = pi.video_id WHERE pi.playlist_id = ? ORDER BY pi.position').all(p.id) as { id: string; visibility: string; user_id: number; status: string }[])
    .filter((x) => canSee(x, me))
    .map((x) => x.id);
  return { id: p.id, name: p.name, desc: p.description, vis: p.visibility, items, created: p.created_at, updated: p.updated_at, ch: p.ch_id, ownerId: p.user_id };
}
export const PL_SELECT = 'SELECT p.*, u.ch_id FROM playlists p JOIN users u ON u.id = p.user_id';
export function getPlaylistFor(id: string, me: SessionUser | null) {
  const p = db().prepare(`${PL_SELECT} WHERE p.id = ?`).get(id) as PlRow | undefined;
  if (!p) return null;
  if (p.visibility === 'private' && (!me || me.id !== p.user_id)) return null;
  return playlistOut(p, me);
}

/** Notifications for the bell menu (text is HTML with every user-supplied value escaped). */
export function notificationsFor(me: SessionUser, limit = 40) {
  const rows = db()
    .prepare(
      `SELECT n.id, n.kind, n.created_at, n.read_at, n.video_id, v.title, v.visibility, v.status, v.user_id AS vowner, a.ch_id AS actor_ch, a.name AS actor_name, c.body AS cbody
       FROM notifications n LEFT JOIN videos v ON v.id = n.video_id LEFT JOIN users a ON a.id = n.actor_id LEFT JOIN comments c ON c.id = n.comment_id
       WHERE n.user_id = ? ORDER BY n.created_at DESC, n.id DESC LIMIT ?`
    )
    .all(me.id, limit) as { id: number; kind: string; created_at: number; read_at: number | null; video_id: string | null; title: string | null; visibility: string | null; status: string | null; vowner: number | null; actor_ch: string | null; actor_name: string | null; cbody: string | null }[];
  return rows
    .filter((n) => !n.video_id || (n.status === 'ready' && (n.visibility !== 'private' || n.vowner === me.id)))
    .map((n) => {
      const snip = (s: string | null) => esc((s || '').slice(0, 80)) + ((s || '').length > 80 ? '…' : '');
      const text =
        n.kind === 'upload' ? `<b>${esc(n.actor_name)}</b> uploaded: ${esc(n.title)}`
        : n.kind === 'self_upload' ? `Your video “${esc(n.title)}” is live.`
        : n.kind === 'comment' ? `<b>${esc(n.actor_name)}</b> commented on “${esc(n.title)}”: ${snip(n.cbody)}`
        : n.kind === 'reply' ? `<b>${esc(n.actor_name)}</b> replied to your comment: ${snip(n.cbody)}`
        : esc(n.title || 'WUNDERLAND TV');
      return { id: 'n' + n.id, ts: n.created_at, chId: n.actor_ch, vid: n.video_id, text, unread: !n.read_at };
    });
}

/** Fan out "new upload" notifications to subscribers once, when a video first becomes public and ready. */
export function notifyUpload(videoId: string) {
  const d = db();
  const v = d.prepare("SELECT id, user_id, visibility, status, notified FROM videos WHERE id = ?").get(videoId) as { id: string; user_id: number; visibility: string; status: string; notified: number } | undefined;
  if (!v || v.status !== 'ready' || v.visibility !== 'public' || v.notified) return 0;
  const tx = d.transaction(() => {
    d.prepare('UPDATE videos SET notified = 1 WHERE id = ?').run(v.id);
    const r = d.prepare(`INSERT INTO notifications (user_id, kind, actor_id, video_id) SELECT s.user_id, 'upload', ?, ? FROM subscriptions s WHERE s.channel_id = ? AND s.bell != 'none' AND s.user_id != ?`).run(v.user_id, v.id, v.user_id, v.user_id);
    d.prepare(`INSERT INTO notifications (user_id, kind, actor_id, video_id) VALUES (?, 'self_upload', ?, ?)`).run(v.user_id, v.user_id, v.id);
    return r.changes;
  });
  return tx();
}
