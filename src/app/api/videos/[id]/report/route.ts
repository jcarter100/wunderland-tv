import { db } from '@/lib/db';
import { body, err, json, str } from '@/lib/api';
import { guard } from '@/lib/guard';
import { canSee, getVideoRow } from '@/lib/catalog';

/** Flag a video for the admins (stored in the reports table). */
export async function POST(req: Request, ctx: { params: Promise<{ id: string }> }) {
  const g = await guard(req, { auth: true, limit: 'report', why: 'Sign in to report videos.' });
  if (g.res) return g.res;
  const { id } = await ctx.params;
  const r = getVideoRow(id);
  if (!r || !canSee(r, g.me)) return err('Video unavailable.', 404);
  db().prepare('INSERT INTO reports (user_id, video_id, reason) VALUES (?,?,?)').run(g.me!.id, id, str((await body(req)).reason, 500));
  return json({ ok: true });
}
