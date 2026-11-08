import { NextResponse } from 'next/server';

export const json = (data: unknown, status = 200) => NextResponse.json(data, { status, headers: { 'Cache-Control': 'no-store' } });
export const err = (message: string, status = 400) => NextResponse.json({ error: message }, { status, headers: { 'Cache-Control': 'no-store' } });

/** Parses a JSON body; returns {} on malformed input. */
export async function body<T = Record<string, unknown>>(req: Request): Promise<T> {
  return (await req.json().catch(() => ({}))) as T;
}
export const str = (v: unknown, max: number) => String(v ?? '').trim().slice(0, max);
export const toInt = (v: unknown): number | null => {
  const n = Number(v);
  return Number.isInteger(n) && n > 0 ? n : null;
};
export const VIS = ['public', 'unlisted', 'private'] as const;
export type Vis = (typeof VIS)[number];
export const vis = (v: unknown, fallback: Vis): Vis => ((VIS as readonly string[]).includes(String(v)) ? (String(v) as Vis) : fallback);
export const CATEGORIES = ['Cinema', 'Animation', 'Sci-Fi', 'Nature', 'Trailers', 'Archive', 'Llamas', 'Behind the scenes', 'Music', 'Education'];
export const monoOf = (name: string) =>
  (name.split(/\s+/).filter(Boolean).map((w) => w[0]).join('').slice(0, 2).toUpperCase() || 'TV').replace(/[^A-Z0-9]/g, '') || 'TV';
export const HANDLE_RE = /^[a-z0-9][a-z0-9._-]{2,29}$/i;
export const RESERVED = ['admin', 'administrator', 'api', 'media', 'wunderland', 'wunderlandtv', 'support', 'staff', 'moderator', 'studio', 'settings', 'upload', 'system', 'root'];
