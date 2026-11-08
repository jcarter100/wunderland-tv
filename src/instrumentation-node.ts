/**
 * Server startup (Node.js runtime only, skipped during `next build`):
 * - validates required production env vars (fails loudly)
 * - opens the DB under DATA_DIR and applies migrations
 * - seeds the 8 house channels (idempotent) and removes abandoned partial uploads
 */
import { assertSessionSecret } from './lib/secret';
import { db, DATA_DIR } from './lib/db';
import { seedChannels, seedVideos } from './lib/seed';
import { cleanupStaleUploads } from './lib/uploads';
import { MAX_UPLOAD_MB, freeBytes } from './lib/files';

if (process.env.NEXT_PHASE !== 'phase-production-build') {
  try {
    assertSessionSecret();
  } catch (e) {
    console.error(`\n[startup] FATAL: ${(e as Error).message}\n`);
    process.exit(1);
  }
  const d = db();
  console.log(`[startup] data dir: ${DATA_DIR}`);
  const n = seedChannels(d);
  if (n) console.log(`[startup] seeded ${n} house channel(s)`);
  const sv = seedVideos(d);
  if (sv) console.log(`[startup] restored ${sv} sample video(s) at 0 views`);
  const removed = cleanupStaleUploads();
  if (removed) console.log(`[startup] removed ${removed} abandoned upload(s)`);
  const free = freeBytes();
  console.log(`[startup] MAX_UPLOAD_MB=${MAX_UPLOAD_MB}${free !== null ? ` · free space on data volume: ${Math.round(free / 1048576)} MB` : ''}`);
  setInterval(() => { try { cleanupStaleUploads(); } catch (e) { console.error(e); } }, 3600_000).unref();
}
