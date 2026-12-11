-- WUNDERLAND TV 3.0 additive schema.
-- NOT applied by this repository. Append as the next migration in
-- wunderland-music src/lib/tv/schema.ts (do not edit migrations 1–3).
-- Safe on existing rows: new columns have defaults, new tables start empty.
-- SQLite ADD COLUMN fails if you run it twice; run once.

ALTER TABLE videos ADD COLUMN access TEXT NOT NULL DEFAULT 'free';
ALTER TABLE videos ADD COLUMN price_sparks INTEGER NOT NULL DEFAULT 0;
ALTER TABLE videos ADD COLUMN premiere_at INTEGER;
ALTER TABLE videos ADD COLUMN music_query TEXT NOT NULL DEFAULT '';
ALTER TABLE videos ADD COLUMN music_isrc TEXT NOT NULL DEFAULT '';

CREATE TABLE IF NOT EXISTS watch_time (
  video_id TEXT NOT NULL REFERENCES videos(id) ON DELETE CASCADE,
  day TEXT NOT NULL,
  seconds INTEGER NOT NULL DEFAULT 0,
  PRIMARY KEY (video_id, day)
);

CREATE TABLE IF NOT EXISTS audience_days (
  user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  day TEXT NOT NULL,
  source TEXT NOT NULL,
  n INTEGER NOT NULL DEFAULT 0,
  PRIMARY KEY (user_id, day, source)
);

CREATE TABLE IF NOT EXISTS playlist_collabs (
  playlist_id TEXT NOT NULL REFERENCES playlists(id) ON DELETE CASCADE,
  channel_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  role TEXT NOT NULL DEFAULT 'editor',
  status TEXT NOT NULL DEFAULT 'invited',
  PRIMARY KEY (playlist_id, channel_id)
);

CREATE TABLE IF NOT EXISTS collab_requests (
  id TEXT PRIMARY KEY,
  from_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  to_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  kind TEXT NOT NULL,
  status TEXT NOT NULL DEFAULT 'pending',
  show_id TEXT,
  playlist_id TEXT,
  note TEXT NOT NULL DEFAULT '',
  created_at INTEGER NOT NULL
);

CREATE TABLE IF NOT EXISTS live_shows (
  id TEXT PRIMARY KEY,
  host_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  title TEXT NOT NULL,
  status TEXT NOT NULL DEFAULT 'scheduled',
  video_id TEXT REFERENCES videos(id) ON DELETE SET NULL,
  created_at INTEGER NOT NULL
);

CREATE TABLE IF NOT EXISTS live_cohosts (
  show_id TEXT NOT NULL REFERENCES live_shows(id) ON DELETE CASCADE,
  channel_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  PRIMARY KEY (show_id, channel_id)
);

CREATE TABLE IF NOT EXISTS tips (
  id TEXT PRIMARY KEY,
  show_id TEXT,
  video_id TEXT,
  from_id INTEGER NOT NULL,
  to_id INTEGER NOT NULL,
  sparks INTEGER NOT NULL,
  created_at INTEGER NOT NULL
);
