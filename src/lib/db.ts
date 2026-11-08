import Database from 'better-sqlite3';
import fs from 'fs';
import path from 'path';
import { MIGRATIONS } from './schema';

/**
 * Every piece of runtime data (SQLite DB + uploaded videos, thumbnails, avatars, banners) lives under DATA_DIR.
 * Locally it defaults to ./data; on Railway point it at the volume mount (/data).
 */
export const DATA_DIR = path.resolve(process.env.DATA_DIR || path.join(process.cwd(), 'data'));
export const UPLOAD_DIR = path.join(DATA_DIR, 'uploads');
export const DB_FILE = path.join(DATA_DIR, 'wunderland-tv.db');

declare global {
  var __wtDb: Database.Database | undefined;
}

export function migrate(db: Database.Database) {
  const current = db.pragma('user_version', { simple: true }) as number;
  for (let v = current; v < MIGRATIONS.length; v++) {
    db.transaction(() => {
      db.exec(MIGRATIONS[v]);
      db.pragma(`user_version = ${v + 1}`);
    })();
    console.log(`[db] applied migration ${v + 1}/${MIGRATIONS.length}`);
  }
}

function open() {
  for (const d of ['videos', 'thumbs', 'avatars', 'banners']) fs.mkdirSync(path.join(UPLOAD_DIR, d), { recursive: true });
  const db = new Database(DB_FILE);
  db.pragma('journal_mode = WAL');
  db.pragma('foreign_keys = ON');
  db.pragma('busy_timeout = 5000');
  migrate(db);
  return db;
}

export function db(): Database.Database {
  if (!global.__wtDb) global.__wtDb = open();
  return global.__wtDb;
}
