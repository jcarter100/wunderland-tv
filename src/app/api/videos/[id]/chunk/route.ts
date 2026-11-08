import fs from 'fs';
import { once } from 'events';
import { db } from '@/lib/db';
import { err, json } from '@/lib/api';
import { guard } from '@/lib/guard';
import { CHUNK_BYTES, MAX_UPLOAD_BYTES, assertSpace, fileIn, sniffVideo } from '@/lib/files';
import { deleteVideo } from '@/lib/uploads';

export const dynamic = 'force-dynamic';

/**
 * PUT /api/videos/<id>/chunk?offset=N — appends one chunk (≤ 8 MB) of the raw file body, streamed straight to disk.
 * The offset must equal the bytes already received, so a failed chunk can simply be retried (resumable).
 * This route is excluded from middleware (which would buffer the body); guard() performs the same-origin check.
 */
export async function PUT(req: Request, ctx: { params: Promise<{ id: string }> }) {
  const g = await guard(req, { auth: true, limit: 'chunk' });
  if (g.res) return g.res;
  const { id } = await ctx.params;
  const d = db();
  const v = d.prepare('SELECT id, user_id, status, file, expected_bytes FROM videos WHERE id = ?').get(id) as { id: string; user_id: number; status: string; file: string; expected_bytes: number } | undefined;
  if (!v || v.user_id !== g.me!.id) return err('Upload not found.', 404);
  if (v.status !== 'uploading') return err('This upload is already complete.', 409);
  const full = fileIn('videos', v.file);
  if (!full || !req.body) return err('Bad upload.', 400);
  const have = fs.existsSync(full) ? fs.statSync(full).size : 0;
  const offset = Number(new URL(req.url).searchParams.get('offset'));
  if (!Number.isInteger(offset) || offset !== have) return json({ error: 'Offset mismatch.', bytes: have }, 409);
  const declared = Number(req.headers.get('content-length') || 0);
  if (declared > CHUNK_BYTES + 1024) return err('Chunk too large.', 413);
  const limit = Math.min(v.expected_bytes, MAX_UPLOAD_BYTES);
  try { assertSpace(Math.min(CHUNK_BYTES, limit - have)); } catch (e) { return err((e as Error).message, 507); }

  const ws = fs.createWriteStream(full, { flags: 'a' });
  const reader = req.body.getReader();
  let n = 0;
  let failed: string | null = null;
  try {
    for (;;) {
      const { done, value } = await reader.read();
      if (done) break;
      n += value.length;
      if (n > CHUNK_BYTES + 1024 || have + n > limit) { failed = 'The file is larger than announced or over the upload limit.'; await reader.cancel(); break; }
      if (!ws.write(value)) await once(ws, 'drain');
    }
  } catch {
    failed = 'The connection was interrupted. The upload will resume.';
  }
  ws.end();
  await once(ws, 'close').catch(() => {});
  if (failed) {
    fs.truncateSync(full, have); // roll back the partial chunk so the client can retry from the same offset
    return json({ error: failed, bytes: have }, failed.startsWith('The file is larger') ? 413 : 400);
  }
  if (have === 0) {
    // reject non-video files on the first chunk instead of after the whole upload
    const fd = fs.openSync(full, 'r');
    const head = Buffer.alloc(64);
    fs.readSync(fd, head, 0, 64, 0);
    fs.closeSync(fd);
    if (!sniffVideo(head)) {
      deleteVideo(id);
      return err('Unsupported video format. Upload an MP4, MOV or WebM file.', 415);
    }
  }
  const bytes = have + n;
  d.prepare('UPDATE videos SET bytes = ? WHERE id = ?').run(bytes, id);
  return json({ ok: true, bytes });
}
