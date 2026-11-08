import { getCurrentUser } from '@/lib/auth';
import { canSee, getVideoRow } from '@/lib/catalog';
import { fileIn, mimeOf } from '@/lib/files';
import { serveFile } from '@/lib/serve';

export const dynamic = 'force-dynamic';

/** Video thumbnail (URLs carry ?v=<updated_at>, so they can be cached long-term). */
export async function GET(req: Request, ctx: { params: Promise<{ id: string }> }) {
  const { id } = await ctx.params;
  const r = getVideoRow(id);
  const me = r && r.visibility === 'private' ? await getCurrentUser() : null;
  if (!r || !r.thumb || !canSee(r, me)) return new Response('Not found', { status: 404 });
  const full = fileIn('thumbs', r.thumb);
  if (!full) return new Response('Not found', { status: 404 });
  try {
    return serveFile(req, full, mimeOf(r.thumb), { 'Cache-Control': r.visibility === 'private' ? 'private, max-age=86400' : 'public, max-age=31536000, immutable' });
  } catch {
    return new Response('Not found', { status: 404 });
  }
}
