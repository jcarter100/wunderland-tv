import { db } from '@/lib/db';
import { body, err, json } from '@/lib/api';
import { guard } from '@/lib/guard';
import { getCurrentUser } from '@/lib/auth';
import { notificationsFor } from '@/lib/catalog';

export const dynamic = 'force-dynamic';

export async function GET() {
  const me = await getCurrentUser();
  if (!me) return err('Sign in first.', 401);
  return json({ notifications: notificationsFor(me) });
}

/** Mark read: { ids: ['n12', …] } or { all: true }. */
export async function POST(req: Request) {
  const g = await guard(req, { auth: true, limit: 'write' });
  if (g.res) return g.res;
  const b = await body(req);
  const d = db();
  const now = Date.now();
  if (b.all) d.prepare('UPDATE notifications SET read_at = ? WHERE user_id = ? AND read_at IS NULL').run(now, g.me!.id);
  else if (Array.isArray(b.ids)) {
    const up = d.prepare('UPDATE notifications SET read_at = ? WHERE id = ? AND user_id = ? AND read_at IS NULL');
    for (const x of b.ids.slice(0, 100)) { const n = Number(String(x).replace(/^n/, '')); if (Number.isInteger(n)) up.run(now, n, g.me!.id); }
  }
  return json({ ok: true, notifications: notificationsFor(g.me!) });
}
