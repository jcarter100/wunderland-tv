import { destroySession } from '@/lib/auth';
import { json } from '@/lib/api';
import { guard } from '@/lib/guard';

export async function POST(req: Request) {
  const g = await guard(req);
  if (g.res) return g.res;
  await destroySession();
  return json({ ok: true });
}
