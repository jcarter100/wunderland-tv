import { db } from '@/lib/db';
import { body, err, json, str } from '@/lib/api';
import { guard } from '@/lib/guard';
import { canSee, getVideoRow } from '@/lib/catalog';

/** Watch later and "Not interested": { list: 'wl' | 'hidden', id, on } adds/removes one video. */
export async function POST(req: Request) {
  const g = await guard(req, { auth: true, limit: 'write' });
  if (g.res) return g.res;
  const b = await body(req);
  const list = String(b.list), id = str(b.id, 20);
  if (!['wl', 'hidden'].includes(list)) return err('Unknown list.');
  const d = db();
  if (b.on) {
    const r = getVideoRow(id);
    if (!r || !canSee(r, g.me)) return err('Video unavailable.', 404);
    if (list === 'wl') {
      const max = (d.prepare('SELECT MAX(position) AS m FROM watch_later WHERE user_id = ?').get(g.me!.id) as { m: number | null }).m ?? 0;
      const pos = b.index !== undefined ? Number(b.index) - 0.5 : max + 1;
      d.prepare('INSERT OR IGNORE INTO watch_later (user_id, video_id, position) VALUES (?,?,?)').run(g.me!.id, id, pos);
    } else d.prepare('INSERT OR IGNORE INTO hidden (user_id, video_id) VALUES (?,?)').run(g.me!.id, id);
  } else d.prepare(`DELETE FROM ${list === 'wl' ? 'watch_later' : 'hidden'} WHERE user_id = ? AND video_id = ?`).run(g.me!.id, id);
  return json({ ok: true });
}

/** Reorder / replace Watch later: { list: 'wl', order: [ids] } (ids not in the list are ignored, missing ones removed). */
export async function PUT(req: Request) {
  const g = await guard(req, { auth: true, limit: 'write' });
  if (g.res) return g.res;
  const b = await body(req);
  if (b.list !== 'wl' || !Array.isArray(b.order)) return err('Bad request.');
  const d = db();
  const order = b.order.map((x: unknown) => str(x, 20));
  d.transaction(() => {
    const have = new Set((d.prepare('SELECT video_id FROM watch_later WHERE user_id = ?').all(g.me!.id) as { video_id: string }[]).map((x) => x.video_id));
    d.prepare('DELETE FROM watch_later WHERE user_id = ?').run(g.me!.id);
    const ins = d.prepare('INSERT OR IGNORE INTO watch_later (user_id, video_id, position) VALUES (?,?,?)');
    order.forEach((id: string, i: number) => { if (have.has(id)) ins.run(g.me!.id, id, i + 1); });
  })();
  return json({ ok: true });
}

/** Restore every "Not interested" video: { list: 'hidden' }. */
export async function DELETE(req: Request) {
  const g = await guard(req, { auth: true, limit: 'write' });
  if (g.res) return g.res;
  db().prepare('DELETE FROM hidden WHERE user_id = ?').run(g.me!.id);
  return json({ ok: true });
}
