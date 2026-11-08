import { db } from '@/lib/db';
import { body, json, str } from '@/lib/api';
import { guard } from '@/lib/guard';

/** Per-account preferences kept on the server: search history and whether watch history is paused. */
export async function PATCH(req: Request) {
  const g = await guard(req, { auth: true, limit: 'write' });
  if (g.res) return g.res;
  const b = await body(req);
  const d = db();
  if (Array.isArray(b.searches)) {
    const list = [...new Set(b.searches.map((s: unknown) => str(s, 100)).filter(Boolean))].slice(0, 20);
    d.prepare('UPDATE users SET searches = ? WHERE id = ?').run(JSON.stringify(list), g.me!.id);
  }
  if (typeof b.historyPaused === 'boolean') d.prepare('UPDATE users SET history_paused = ? WHERE id = ?').run(b.historyPaused ? 1 : 0, g.me!.id);
  return json({ ok: true });
}
