import fs from 'fs';
import path from 'path';
import crypto from 'crypto';
import { DATA_DIR, UPLOAD_DIR } from './db';

/** Maximum size of one uploaded video. Uploads are streamed to disk in chunks, never held in memory. */
export const MAX_UPLOAD_MB = Math.max(1, Number(process.env.MAX_UPLOAD_MB) || 1024);
export const MAX_UPLOAD_BYTES = MAX_UPLOAD_MB * 1024 * 1024;
/** Upload chunk size the client uses (keeps every request short, well under proxy timeouts). */
export const CHUNK_BYTES = 8 * 1024 * 1024;
export const MAX_IMAGE_BYTES = 4 * 1024 * 1024;
/** Space that must stay free on the volume after an upload (DB, WAL, thumbnails). */
const RESERVE_BYTES = 32 * 1024 * 1024;

export type Folder = 'videos' | 'thumbs' | 'avatars' | 'banners';
export const dirOf = (f: Folder) => path.join(UPLOAD_DIR, f);
export const fileIn = (f: Folder, name: string) => {
  const full = path.resolve(dirOf(f), name);
  return full.startsWith(path.resolve(dirOf(f)) + path.sep) ? full : null;
};
export const newName = (ext: string) => `${Date.now().toString(36)}-${crypto.randomBytes(8).toString('hex')}${ext}`;

/** Identify an uploaded video by its magic bytes. MP4/MOV (ISO BMFF `ftyp`) and WebM/Matroska (EBML). */
export function sniffVideo(buf: Buffer): { ext: '.mp4' | '.webm'; mime: string } | null {
  if (buf.length >= 12 && buf.toString('latin1', 4, 8) === 'ftyp') return { ext: '.mp4', mime: 'video/mp4' };
  if (buf.length >= 4 && buf.readUInt32BE(0) === 0x1a45dfa3) return { ext: '.webm', mime: 'video/webm' };
  return null;
}

/** Decode a `data:image/...;base64,` URL (client-side canvas output) into a validated image buffer. */
export function decodeImage(dataUrl: unknown): { buf: Buffer; ext: string } {
  const m = /^data:image\/(jpeg|png|webp);base64,([A-Za-z0-9+/=]+)$/.exec(String(dataUrl || ''));
  if (!m) throw new Error('Unsupported image. Use a JPEG, PNG or WebP image.');
  const buf = Buffer.from(m[2], 'base64');
  if (!buf.length || buf.length > MAX_IMAGE_BYTES) throw new Error('Image too large (max 4 MB).');
  const jpg = buf[0] === 0xff && buf[1] === 0xd8 && buf[2] === 0xff;
  const png = buf.length > 8 && buf.readUInt32BE(0) === 0x89504e47;
  const webp = buf.toString('latin1', 0, 4) === 'RIFF' && buf.toString('latin1', 8, 12) === 'WEBP';
  if (!jpg && !png && !webp) throw new Error('That does not look like an image.');
  return { buf, ext: jpg ? '.jpg' : png ? '.png' : '.webp' };
}

export function saveImage(folder: Folder, dataUrl: unknown): string {
  const { buf, ext } = decodeImage(dataUrl);
  const name = newName(ext);
  fs.writeFileSync(path.join(dirOf(folder), name), buf);
  return name;
}

export function removeFile(folder: Folder, name: string | null | undefined) {
  if (!name) return;
  const full = fileIn(folder, name);
  if (full) fs.rmSync(full, { force: true });
}

/** Free bytes on the data volume (null if the platform can't tell). */
export function freeBytes(): number | null {
  try {
    const s = fs.statfsSync(DATA_DIR);
    return Number(s.bavail) * Number(s.bsize);
  } catch {
    return null;
  }
}
export function assertSpace(bytes: number) {
  const free = freeBytes();
  if (free !== null && free - bytes < RESERVE_BYTES) throw new Error('The server is out of storage space for uploads right now. Please try a smaller file later.');
}

export const IMAGE_MIME: Record<string, string> = { '.jpg': 'image/jpeg', '.png': 'image/png', '.webp': 'image/webp' };
export const mimeOf = (name: string) => IMAGE_MIME[path.extname(name).toLowerCase()] || 'application/octet-stream';
