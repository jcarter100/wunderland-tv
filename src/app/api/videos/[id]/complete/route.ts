import fs from 'fs';
import { db } from '@/lib/db';
import { err, json } from '@/lib/api';
import { guard } from '@/lib/guard';
import { fileIn, newName, sniffVideo } from '@/lib/files';
import { getVideoRow, notifyUpload, videoOut } from '@/lib/catalog';
import { deleteVideo } from '@/lib/uploads';

/** Finish an upload: verify the size and file signature, publish, and notify subscribers (public videos). */
export async function POST(req: Request, ctx: { params: Promise<{ id: string }> }) {
  const g = await guard(req, { auth: true, limit: 'write' });
  if (g.res) return g.res;
  const { id } = await ctx.params;
  const d = db();
  const v = d.prepare('SELECT id, user_id, status, file, expected_bytes FROM videos WHERE id = ?').get(id) as { id: string; user_id: number; status: string; file: string; expected_bytes: number } | undefined;
  if (!v || v.user_id !== g.me!.id) return err('Upload not found.', 404);
  if (v.status === 'ready') return json({ ok: true, video: videoOut(getVideoRow(id)!, g.me!) });
  const full = fileIn('videos', v.file);
  const size = full && fs.existsSync(full) ? fs.statSync(full).size : 0;
  if (size !== v.expected_bytes) return json({ error: 'The upload is incomplete.', bytes: size }, 409);
  const fd = fs.openSync(full!, 'r');
  const head = Buffer.alloc(64);
  fs.readSync(fd, head, 0, 64, 0);
  fs.closeSync(fd);
  const kind = sniffVideo(head);
  if (!kind) {
    deleteVideo(id);
    return err('Unsupported video format. Upload an MP4, MOV or WebM file.', 415);
  }
  const name = newName(kind.ext);
  fs.renameSync(full!, fileIn('videos', name)!);
  const now = Date.now();
  d.prepare("UPDATE videos SET status = 'ready', file = ?, mime = ?, bytes = ?, published_at = ?, updated_at = ? WHERE id = ?").run(name, kind.mime, size, now, now, id);
  notifyUpload(id);
  return json({ ok: true, video: videoOut(getVideoRow(id)!, g.me!) });
}
