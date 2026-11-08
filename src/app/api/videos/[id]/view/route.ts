import { db } from '@/lib/db';
import { err, json } from '@/lib/api';
import { guard } from '@/lib/guard';
import { viewerKey } from '@/lib/auth';
import { canSee, getVideoRow } from '@/lib/catalog';

const WINDOW_MS = 6 * 3600_000; // one view per viewer per video per 6 hours (a "session")

export async function POST(req: Request, ctx: { params: Promise<{ id: string }> }) {
  const g = await guard(req, { limit: 'view' });
  if (g.res) return g.res;
  const { id } = await ctx.params;
  const r = getVideoRow(id);
  if (!r || !canSee(r, g.me)) return err('Video unavailable.', 404);
  const key = await viewerKey(g.me);
  const d = db();
  const now = Date.now();
  const counted = d.transaction(() => {
    const prev = d.prepare('SELECT last_at FROM views WHERE video_id = ? AND viewer = ?').get(id, key) as { last_at: number } | undefined;
    if (prev && now - prev.last_at < WINDOW_MS) return false;
    d.prepare('INSERT INTO views (video_id, viewer, last_at) VALUES (?,?,?) ON CONFLICT(video_id, viewer) DO UPDATE SET last_at = excluded.last_at').run(id, key, now);
    d.prepare('UPDATE videos SET views = views + 1 WHERE id = ?').run(id);
    return true;
  })();
  const views = (d.prepare('SELECT views FROM videos WHERE id = ?').get(id) as { views: number }).views;
  return json({ ok: true, counted, views });
}
