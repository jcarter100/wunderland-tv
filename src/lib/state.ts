import { db } from './db';
import type { SessionUser } from './auth';
import { CHANNEL_SELECT, PL_SELECT, VIDEO_SELECT, canSee, channelOut, notificationsFor, playlistOut, videoOut, type VideoRow } from './catalog';
import { CHUNK_BYTES, MAX_UPLOAD_MB } from './files';

const FEED_LIMIT = 1000;

/** Everything the single-page front-end needs to render synchronously: catalog + the signed-in user's own state. */
export function bootstrap(me: SessionUser | null) {
  const d = db();
  const vids = new Map<string, VideoRow>();
  for (const r of d.prepare(`${VIDEO_SELECT} WHERE v.status = 'ready' AND v.visibility = 'public' ORDER BY v.published_at DESC LIMIT ?`).all(FEED_LIMIT) as VideoRow[]) vids.set(r.id, r);
  let mine = null;
  let notifications: ReturnType<typeof notificationsFor> = [];
  const chIds = new Set<string>();
  const publicPls = (d.prepare(`${PL_SELECT} WHERE p.visibility = 'public' ORDER BY p.updated_at DESC LIMIT 300`).all() as Parameters<typeof playlistOut>[0][]).map((p) => playlistOut(p, me)).filter((p) => p.items.length || (me && p.ownerId === me.id));
  if (me) {
    for (const r of d.prepare(`${VIDEO_SELECT} WHERE v.user_id = ? AND v.status = 'ready'`).all(me.id) as VideoRow[]) vids.set(r.id, r);
    const subs = d.prepare('SELECT u.ch_id, s.bell FROM subscriptions s JOIN users u ON u.id = s.channel_id WHERE s.user_id = ? ORDER BY s.created_at').all(me.id) as { ch_id: string; bell: string }[];
    const col = (sql: string) => (d.prepare(sql).all(me.id) as { id: string }[]).map((x) => x.id);
    const liked = col('SELECT video_id AS id FROM ratings WHERE user_id = ? AND value = 1 ORDER BY created_at DESC');
    const disliked = col('SELECT video_id AS id FROM ratings WHERE user_id = ? AND value = -1 ORDER BY created_at DESC');
    const watchLater = col('SELECT video_id AS id FROM watch_later WHERE user_id = ? ORDER BY position');
    const hidden = col('SELECT video_id AS id FROM hidden WHERE user_id = ?');
    const history = (d.prepare('SELECT video_id AS id, watched_at AS t, pos, dur FROM history WHERE user_id = ? ORDER BY watched_at DESC LIMIT 300').all(me.id) as { id: string; t: number; pos: number; dur: number }[]);
    const playlists = (d.prepare(`${PL_SELECT} WHERE p.user_id = ? ORDER BY p.updated_at DESC`).all(me.id) as Parameters<typeof playlistOut>[0][]).map((p) => playlistOut(p, me));
    const saved = (d.prepare(`${PL_SELECT} JOIN saved_playlists sp ON sp.playlist_id = p.id WHERE sp.user_id = ? AND (p.visibility != 'private' OR p.user_id = ?)`).all(me.id, me.id) as Parameters<typeof playlistOut>[0][]).map((p) => playlistOut(p, me));
    // videos referenced by the user's lists (e.g. unlisted videos they saved) so every list renders without extra requests
    const refs = new Set<string>([...liked, ...disliked, ...watchLater, ...history.map((h) => h.id), ...playlists.flatMap((p) => p.items), ...saved.flatMap((p) => p.items), ...publicPls.flatMap((p) => p.items)]);
    const one = d.prepare(`${VIDEO_SELECT} WHERE v.id = ?`);
    for (const id of refs) if (!vids.has(id)) { const r = one.get(id) as VideoRow | undefined; if (r && canSee(r, me)) vids.set(id, r); }
    const seen = (id: string) => vids.has(id);
    mine = {
      subs: subs.map((s) => s.ch_id), bells: Object.fromEntries(subs.map((s) => [s.ch_id, s.bell])),
      liked: liked.filter(seen), disliked: disliked.filter(seen), watchLater: watchLater.filter(seen), hidden,
      history: history.filter((h) => seen(h.id)), historyPaused: me.historyPaused, searches: me.searches,
      playlists, savedPlaylists: saved.map((p) => p.id), savedData: saved,
    };
    subs.forEach((s) => chIds.add(s.ch_id));
    chIds.add(me.chId);
    notifications = notificationsFor(me);
  } else {
    for (const p of publicPls) for (const id of p.items) if (!vids.has(id)) { const r = d.prepare(`${VIDEO_SELECT} WHERE v.id = ?`).get(id) as VideoRow | undefined; if (r && canSee(r, null)) vids.set(id, r); }
  }
  for (const r of vids.values()) chIds.add(r.ch_id);
  for (const p of publicPls) chIds.add(p.ch);
  const chans = (d.prepare(`${CHANNEL_SELECT} WHERE u.is_seed = 1 OR u.ch_id IN (SELECT value FROM json_each(?)) ORDER BY u.is_seed DESC, u.id`).all(JSON.stringify([...chIds])) as Parameters<typeof channelOut>[0][]).map(channelOut);
  return {
    me: me && { id: me.id, ch: me.chId, name: me.name, handle: me.handle, mono: me.mono, email: me.email, role: me.role, avatar: me.avatar, created: me.createdAt },
    channels: chans,
    videos: [...vids.values()].map((r) => videoOut(r, me)),
    playlists: publicPls,
    mine,
    notifications,
    config: { maxUploadMb: MAX_UPLOAD_MB, chunkBytes: CHUNK_BYTES },
    at: Date.now(),
  };
}
