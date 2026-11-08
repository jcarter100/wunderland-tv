/**
 * Minimal in-process fixed-window rate limiter (same approach as Wunderland Music). Good enough for a single Railway
 * instance (state resets on restart and is not shared between replicas).
 */
import { NextResponse } from 'next/server';

type Bucket = { count: number; reset: number };
declare global {
  var __wtRate: Map<string, Bucket> | undefined;
}
const buckets = (global.__wtRate ??= new Map());
let lastSweep = Date.now();

export function hit(key: string, max: number, windowMs: number): { ok: boolean; retryAfter: number } {
  const now = Date.now();
  if (now - lastSweep > 60_000 || buckets.size > 50_000) {
    for (const [k, b] of buckets) if (b.reset <= now) buckets.delete(k);
    lastSweep = now;
  }
  let b = buckets.get(key);
  if (!b || b.reset <= now) {
    b = { count: 0, reset: now + windowMs };
    buckets.set(key, b);
  }
  b.count++;
  return { ok: b.count <= max, retryAfter: Math.max(1, Math.ceil((b.reset - now) / 1000)) };
}

/** Client IP behind Railway's proxy: prefer X-Real-IP, else the right-most X-Forwarded-For entry (added by the proxy). */
export function clientIp(h: Headers): string {
  const real = h.get('x-real-ip')?.trim();
  if (real) return real;
  const xff = h.get('x-forwarded-for');
  if (xff) {
    const parts = xff.split(',').map((s) => s.trim()).filter(Boolean);
    if (parts.length) return parts[parts.length - 1];
  }
  return 'local';
}

const scale = Math.max(1, Number(process.env.RATE_LIMIT_SCALE) || 1); // tests can loosen limits locally

export const LIMITS = {
  login: [10, 5 * 60_000],
  loginId: [10, 15 * 60_000],
  signup: [5, 60 * 60_000],
  upload: [20, 60 * 60_000], // new videos per hour
  chunk: [2000, 60 * 60_000], // upload chunk requests per hour
  comment: [20, 60_000],
  write: [300, 60_000], // likes, subscriptions, playlists…
  view: [120, 60_000],
  profile: [30, 10 * 60_000],
  report: [10, 60 * 60_000],
} as const satisfies Record<string, readonly [number, number]>;

/** Returns a 429 response if the limit for `name` is exceeded for this subject (user id or IP), else null. */
export function rateLimit(req: Request, name: keyof typeof LIMITS, subject?: string | number): NextResponse | null {
  const [max, windowMs] = LIMITS[name];
  const who = subject !== undefined ? String(subject) : `ip:${clientIp(req.headers)}`;
  const r = hit(`${name}:${who}`, max * scale, windowMs);
  if (r.ok) return null;
  return NextResponse.json(
    { error: 'Too many requests — please slow down and try again shortly.' },
    { status: 429, headers: { 'Retry-After': String(r.retryAfter) } }
  );
}
