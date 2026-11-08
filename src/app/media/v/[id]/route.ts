import { getCurrentUser } from '@/lib/auth';
import { canSee, getVideoRow } from '@/lib/catalog';
import { fileIn } from '@/lib/files';
import { serveFile } from '@/lib/serve';

export const dynamic = 'force-dynamic';

/** Streams an uploaded video with HTTP Range support. Private videos only for their owner (and admins). */
export async function GET(req: Request, ctx: { params: Promise<{ id: string }> }) {
  const { id } = await ctx.params;
  const r = getVideoRow(id);
  const me = r && r.visibility === 'private' ? await getCurrentUser() : null;
  if (!r || !canSee(r, me)) return new Response('Not found', { status: 404 });
  if (r.ext_url) return Response.redirect(r.ext_url, 302);
  const full = r.file ? fileIn('videos', r.file) : null;
  if (!full) return new Response('Not found', { status: 404 });
  try {
    return serveFile(req, full, r.mime || 'video/mp4', { 'Cache-Control': r.visibility === 'public' ? 'public, max-age=3600' : 'private, max-age=3600' });
  } catch {
    return new Response('Not found', { status: 404 });
  }
}
