import fs from 'fs';
import { db, DATA_DIR } from '@/lib/db';

export const dynamic = 'force-dynamic';

/** Railway healthcheck: DB answers and DATA_DIR is writable. */
export async function GET() {
  try {
    db().prepare('SELECT 1').get();
    fs.accessSync(DATA_DIR, fs.constants.W_OK);
    return Response.json({ ok: true });
  } catch (e) {
    return Response.json({ ok: false, error: (e as Error).message }, { status: 503 });
  }
}
