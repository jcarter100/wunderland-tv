import { db } from '@/lib/db';
import { fileIn, mimeOf } from '@/lib/files';
import { serveFile } from '@/lib/serve';

export const dynamic = 'force-dynamic';

/** Channel avatar image (URLs carry ?v=<updated_at>, so they can be cached long-term). */
export async function GET(req: Request, ctx: { params: Promise<{ id: string }> }) {
  const { id } = await ctx.params;
  const r = db().prepare('SELECT avatar AS f FROM users WHERE id = ?').get(Number(id)) as { f: string | null } | undefined;
  const full = r?.f ? fileIn('avatars', r.f) : null;
  if (!full) return new Response('Not found', { status: 404 });
  try {
    return serveFile(req, full, mimeOf(r!.f!), { 'Cache-Control': 'public, max-age=31536000, immutable' });
  } catch {
    return new Response('Not found', { status: 404 });
  }
}
