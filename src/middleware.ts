import { NextResponse, type NextRequest } from 'next/server';
import { crossOrigin } from './lib/origin';

/** Blocks cross-site POST/PUT/PATCH/DELETE to the JSON API (CSRF). */
export function middleware(req: NextRequest) {
  if (crossOrigin(req)) return NextResponse.json({ error: 'Cross-origin request blocked.' }, { status: 403 });
  return NextResponse.next();
}

// The upload chunk route is deliberately NOT matched: when middleware runs, Next.js buffers the request body (and caps it),
// which would defeat streaming uploads to disk. That route calls crossOrigin() itself before reading the body.
export const config = { matcher: ['/api/((?!videos/[^/]+/chunk$).*)'] };
