import crypto from 'crypto';
import { db } from '@/lib/db';
import { CATEGORIES, body, err, json, str, vis } from '@/lib/api';
import { guard } from '@/lib/guard';
import { CHUNK_BYTES, MAX_UPLOAD_BYTES, MAX_UPLOAD_MB, assertSpace, newName, removeFile, saveImage } from '@/lib/files';

/**
 * Step 1 of an upload: create the video record (status "uploading") with its details and thumbnail.
 * Step 2: PUT the file in chunks to /api/videos/<id>/chunk?offset=N.  Step 3: POST /api/videos/<id>/complete.
 */
export async function POST(req: Request) {
  const g = await guard(req, { auth: true, limit: 'upload', why: 'Sign in to upload videos.' });
  if (g.res) return g.res;
  const b = await body(req);
  const title = str(b.title, 100);
  if (!title) return err('A title is required.');
  const size = Number(b.size);
  if (!Number.isFinite(size) || size <= 0) return err('Choose a video file.');
  if (size > MAX_UPLOAD_BYTES) return err(`That file is too large. The limit is ${MAX_UPLOAD_MB >= 1024 ? MAX_UPLOAD_MB / 1024 + ' GB' : MAX_UPLOAD_MB + ' MB'}.`, 413);
  try { assertSpace(size); } catch (e) { return err((e as Error).message, 507); }
  const duration = Math.max(0, Number(b.duration) || 0), width = Math.max(0, Math.round(Number(b.width) || 0)), height = Math.max(0, Math.round(Number(b.height) || 0));
  const tags = (Array.isArray(b.tags) ? b.tags : String(b.tags || '').split(',')).map((t: unknown) => str(t, 40).toLowerCase()).filter(Boolean).slice(0, 15);
  const cat = CATEGORIES.includes(String(b.cat)) ? String(b.cat) : 'Cinema';
  let thumb: string | null = null;
  try { if (b.thumb) thumb = saveImage('thumbs', b.thumb); } catch (e) { return err((e as Error).message); }
  const id = crypto.randomBytes(8).toString('base64url').slice(0, 11);
  try {
    db().prepare(
      `INSERT INTO videos (id, user_id, title, description, category, tags, visibility, is_short, duration, width, height, status, file, expected_bytes, file_name, thumb)
       VALUES (?,?,?,?,?,?,?,?,?,?,?, 'uploading', ?, ?, ?, ?)`
    ).run(id, g.me!.id, title, str(b.desc, 5000), cat, JSON.stringify(tags), vis(b.visibility, 'public'), b.short ? 1 : 0, duration, width, height, newName('.part'), size, str(b.fileName, 200), thumb);
  } catch (e) {
    removeFile('thumbs', thumb);
    throw e;
  }
  return json({ ok: true, id, chunkBytes: CHUNK_BYTES });
}
