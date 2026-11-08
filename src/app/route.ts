import { shell } from '@/lib/shell';

export const dynamic = 'force-dynamic';

/** GET / — the WUNDERLAND TV single-page app. All routes are hash routes (#/watch/<id>, #/channel/<id>, …). */
export function GET() {
  const { html, etag } = shell();
  return new Response(html, { headers: { 'Content-Type': 'text/html; charset=utf-8', 'Cache-Control': 'no-cache', ETag: etag } });
}
