import fs from 'fs';
import { db } from './db';
import { fileIn, removeFile } from './files';

/** Partial uploads that never completed (tab closed, network lost) are deleted after 24 hours. */
export function cleanupStaleUploads(maxAgeMs = 24 * 3600_000): number {
  const d = db();
  const rows = d.prepare("SELECT id, file, thumb FROM videos WHERE status = 'uploading' AND created_at < ?").all(Date.now() - maxAgeMs) as { id: string; file: string | null; thumb: string | null }[];
  for (const r of rows) {
    removeFile('videos', r.file);
    removeFile('thumbs', r.thumb);
    d.prepare('DELETE FROM videos WHERE id = ?').run(r.id);
  }
  return rows.length;
}

/** Deletes a video row and its files (video + thumbnail). */
export function deleteVideo(id: string) {
  const d = db();
  const r = d.prepare('SELECT file, thumb FROM videos WHERE id = ?').get(id) as { file: string | null; thumb: string | null } | undefined;
  if (!r) return false;
  d.prepare('DELETE FROM videos WHERE id = ?').run(id);
  removeFile('videos', r.file);
  removeFile('thumbs', r.thumb);
  return true;
}

/** Deletes an account (and therefore its channel): all videos + files, avatar/banner, and everything that cascades. */
export function deleteAccount(userId: number) {
  const d = db();
  const u = d.prepare('SELECT avatar, banner FROM users WHERE id = ?').get(userId) as { avatar: string | null; banner: string | null } | undefined;
  if (!u) return false;
  const vids = d.prepare('SELECT file, thumb FROM videos WHERE user_id = ?').all(userId) as { file: string | null; thumb: string | null }[];
  d.prepare('DELETE FROM users WHERE id = ?').run(userId);
  for (const v of vids) { removeFile('videos', v.file); removeFile('thumbs', v.thumb); }
  removeFile('avatars', u.avatar);
  removeFile('banners', u.banner);
  return true;
}

export const videoPath = (name: string | null) => (name ? fileIn('videos', name) : null);
export const fileSize = (full: string | null) => { try { return full ? fs.statSync(full).size : 0; } catch { return 0; } };
