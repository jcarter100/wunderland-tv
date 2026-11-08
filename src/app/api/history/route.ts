import { db } from '@/lib/db';
import { body, err, json, str } from '@/lib/api';
import { guard } from '@/lib/guard';
import { canSee, getVideoRow } from '@/lib/catalog';

/** Record a watch / resume position ({ id, pos, dur, touch }) unless the user paused watch history. */
export async function POST(req: Request) {
  const g = await guard(req, { auth: true, limit: 'write' });
  if (g.res) return g.res;
  const b = await body(req);
  const id = str(b.id, 20);
  if (g.me!.historyPaused) return json({ ok: true, paused: true });
  const r = getVideoRow(id);
  if (!r || !canSee(r, g.me)) return err('Video unavailable.', 404);
  const pos = Math.max(0, Number(b.pos) || 0), dur = Math.max(0, Number(b.dur) || 0);
  const t = Number(b.t) > 0 ? Math.min(Number(b.t), Date.now()) : Date.now();
  if (b.touch === false) db().prepare('UPDATE history SET pos = ?, dur = CASE WHEN ? > 0 THEN ? ELSE dur END WHERE user_id = ? AND video_id = ?').run(pos, dur, dur, g.me!.id, id);
  else db().prepare('INSERT INTO history (user_id, video_id, watched_at, pos, dur) VALUES (?,?,?,?,?) ON CONFLICT(user_id, video_id) DO UPDATE SET watched_at = excluded.watched_at, pos = excluded.pos, dur = CASE WHEN excluded.dur > 0 THEN excluded.dur ELSE dur END')
    .run(g.me!.id, id, t, pos, dur);
  return json({ ok: true });
}

/** Remove one entry (?id=) or clear all watch history. */
export async function DELETE(req: Request) {
  const g = await guard(req, { auth: true, limit: 'write' });
  if (g.res) return g.res;
  const id = new URL(req.url).searchParams.get('id');
  if (id) db().prepare('DELETE FROM history WHERE user_id = ? AND video_id = ?').run(g.me!.id, id);
  else db().prepare('DELETE FROM history WHERE user_id = ?').run(g.me!.id);
  return json({ ok: true });
}
