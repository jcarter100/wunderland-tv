import { db } from '@/lib/db';
import { err } from '@/lib/api';
import { getCurrentUser } from '@/lib/auth';

export const dynamic = 'force-dynamic';

/** Download everything stored about your account as JSON (no password hash, no session tokens). */
export async function GET() {
  const me = await getCurrentUser();
  if (!me) return err('Sign in first.', 401);
  const d = db();
  const q = (sql: string) => d.prepare(sql).all(me.id);
  const data = {
    exported_at: new Date().toISOString(),
    account: d.prepare('SELECT ch_id, email, name, handle, about, location, created_at FROM users WHERE id = ?').get(me.id),
    videos: q('SELECT id, title, description, category, tags, visibility, is_short, duration, views, likes, dislikes, created_at, published_at FROM videos WHERE user_id = ?'),
    comments: q('SELECT id, video_id, parent_id, body, created_at, edited_at FROM comments WHERE user_id = ?'),
    subscriptions: q('SELECT u.ch_id, s.bell, s.created_at FROM subscriptions s JOIN users u ON u.id = s.channel_id WHERE s.user_id = ?'),
    ratings: q('SELECT video_id, value, created_at FROM ratings WHERE user_id = ?'),
    history: q('SELECT video_id, watched_at, pos, dur FROM history WHERE user_id = ?'),
    watch_later: q('SELECT video_id FROM watch_later WHERE user_id = ? ORDER BY position'),
    playlists: q('SELECT id, name, description, visibility, created_at, updated_at, (SELECT json_group_array(video_id) FROM (SELECT video_id FROM playlist_items WHERE playlist_id = playlists.id ORDER BY position)) AS items FROM playlists WHERE user_id = ?'),
    searches: JSON.parse(String((d.prepare('SELECT searches FROM users WHERE id = ?').get(me.id) as { searches: string }).searches)),
  };
  return new Response(JSON.stringify(data, null, 2), { headers: { 'Content-Type': 'application/json', 'Content-Disposition': 'attachment; filename="wunderland-tv-data.json"', 'Cache-Control': 'no-store' } });
}
