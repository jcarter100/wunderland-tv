/** Ordered SQL migrations. Never edit an applied migration; append a new one. PRAGMA user_version tracks progress. */
export const MIGRATIONS: string[] = [
  `
  CREATE TABLE users (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    ch_id TEXT NOT NULL UNIQUE,              -- public channel id used in URLs (#/channel/<ch_id>)
    email TEXT UNIQUE COLLATE NOCASE,        -- NULL for seeded channels (no login until handed over)
    password_hash TEXT NOT NULL,
    role TEXT NOT NULL DEFAULT 'user' CHECK (role IN ('user','admin')),
    name TEXT NOT NULL,
    handle TEXT NOT NULL UNIQUE COLLATE NOCASE, -- without the leading @
    mono TEXT NOT NULL,
    about TEXT NOT NULL DEFAULT '',
    location TEXT NOT NULL DEFAULT '',
    links TEXT NOT NULL DEFAULT '[]',
    verified INTEGER NOT NULL DEFAULT 0,
    banner_style INTEGER NOT NULL DEFAULT 0,
    avatar TEXT,                             -- stored file name under uploads/avatars
    banner TEXT,                             -- stored file name under uploads/banners
    base_subs INTEGER NOT NULL DEFAULT 0,    -- display offset for the seeded channels
    is_seed INTEGER NOT NULL DEFAULT 0,
    history_paused INTEGER NOT NULL DEFAULT 0,
    searches TEXT NOT NULL DEFAULT '[]',
    created_at INTEGER NOT NULL DEFAULT (unixepoch() * 1000),
    updated_at INTEGER NOT NULL DEFAULT (unixepoch() * 1000)
  );
  CREATE TABLE sessions (
    token TEXT PRIMARY KEY,
    user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    expires_at INTEGER NOT NULL
  );
  CREATE INDEX sessions_user ON sessions(user_id);
  CREATE TABLE videos (
    id TEXT PRIMARY KEY,
    user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    title TEXT NOT NULL,
    description TEXT NOT NULL DEFAULT '',
    category TEXT NOT NULL DEFAULT 'Cinema',
    tags TEXT NOT NULL DEFAULT '[]',
    visibility TEXT NOT NULL DEFAULT 'public' CHECK (visibility IN ('public','unlisted','private')),
    is_short INTEGER NOT NULL DEFAULT 0,
    duration REAL NOT NULL DEFAULT 0,
    width INTEGER NOT NULL DEFAULT 0,
    height INTEGER NOT NULL DEFAULT 0,
    status TEXT NOT NULL DEFAULT 'uploading' CHECK (status IN ('uploading','ready')),
    file TEXT,                               -- stored file name under uploads/videos
    mime TEXT,
    bytes INTEGER NOT NULL DEFAULT 0,        -- bytes received so far / final size
    expected_bytes INTEGER NOT NULL DEFAULT 0,
    file_name TEXT NOT NULL DEFAULT '',
    thumb TEXT,                              -- stored file name under uploads/thumbs
    views INTEGER NOT NULL DEFAULT 0,
    likes INTEGER NOT NULL DEFAULT 0,
    dislikes INTEGER NOT NULL DEFAULT 0,
    pinned_comment INTEGER,
    notified INTEGER NOT NULL DEFAULT 0,
    created_at INTEGER NOT NULL DEFAULT (unixepoch() * 1000),
    published_at INTEGER,
    updated_at INTEGER NOT NULL DEFAULT (unixepoch() * 1000)
  );
  CREATE INDEX videos_user ON videos(user_id);
  CREATE INDEX videos_feed ON videos(status, visibility, published_at);
  CREATE TABLE views (
    video_id TEXT NOT NULL REFERENCES videos(id) ON DELETE CASCADE,
    viewer TEXT NOT NULL,
    last_at INTEGER NOT NULL,
    PRIMARY KEY (video_id, viewer)
  );
  CREATE TABLE ratings (
    user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    video_id TEXT NOT NULL REFERENCES videos(id) ON DELETE CASCADE,
    value INTEGER NOT NULL CHECK (value IN (1,-1)),
    created_at INTEGER NOT NULL DEFAULT (unixepoch() * 1000),
    PRIMARY KEY (user_id, video_id)
  );
  CREATE INDEX ratings_video ON ratings(video_id);
  CREATE TABLE comments (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    video_id TEXT NOT NULL REFERENCES videos(id) ON DELETE CASCADE,
    user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    parent_id INTEGER REFERENCES comments(id) ON DELETE CASCADE,
    body TEXT NOT NULL,
    likes INTEGER NOT NULL DEFAULT 0,
    hearted INTEGER NOT NULL DEFAULT 0,
    created_at INTEGER NOT NULL DEFAULT (unixepoch() * 1000),
    edited_at INTEGER
  );
  CREATE INDEX comments_video ON comments(video_id);
  CREATE INDEX comments_parent ON comments(parent_id);
  CREATE TABLE comment_votes (
    user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    comment_id INTEGER NOT NULL REFERENCES comments(id) ON DELETE CASCADE,
    value INTEGER NOT NULL CHECK (value IN (1,-1)),
    PRIMARY KEY (user_id, comment_id)
  );
  CREATE TABLE subscriptions (
    user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    channel_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    bell TEXT NOT NULL DEFAULT 'personalized' CHECK (bell IN ('all','personalized','none')),
    created_at INTEGER NOT NULL DEFAULT (unixepoch() * 1000),
    PRIMARY KEY (user_id, channel_id)
  );
  CREATE INDEX subscriptions_channel ON subscriptions(channel_id);
  CREATE TABLE history (
    user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    video_id TEXT NOT NULL REFERENCES videos(id) ON DELETE CASCADE,
    watched_at INTEGER NOT NULL,
    pos REAL NOT NULL DEFAULT 0,
    dur REAL NOT NULL DEFAULT 0,
    PRIMARY KEY (user_id, video_id)
  );
  CREATE TABLE watch_later (
    user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    video_id TEXT NOT NULL REFERENCES videos(id) ON DELETE CASCADE,
    position REAL NOT NULL,
    PRIMARY KEY (user_id, video_id)
  );
  CREATE TABLE hidden (
    user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    video_id TEXT NOT NULL REFERENCES videos(id) ON DELETE CASCADE,
    PRIMARY KEY (user_id, video_id)
  );
  CREATE TABLE playlists (
    id TEXT PRIMARY KEY,
    user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    name TEXT NOT NULL,
    description TEXT NOT NULL DEFAULT '',
    visibility TEXT NOT NULL DEFAULT 'private' CHECK (visibility IN ('public','unlisted','private')),
    created_at INTEGER NOT NULL DEFAULT (unixepoch() * 1000),
    updated_at INTEGER NOT NULL DEFAULT (unixepoch() * 1000)
  );
  CREATE INDEX playlists_user ON playlists(user_id);
  CREATE TABLE playlist_items (
    playlist_id TEXT NOT NULL REFERENCES playlists(id) ON DELETE CASCADE,
    video_id TEXT NOT NULL REFERENCES videos(id) ON DELETE CASCADE,
    position REAL NOT NULL,
    PRIMARY KEY (playlist_id, video_id)
  );
  CREATE TABLE saved_playlists (
    user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    playlist_id TEXT NOT NULL REFERENCES playlists(id) ON DELETE CASCADE,
    PRIMARY KEY (user_id, playlist_id)
  );
  CREATE TABLE notifications (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    kind TEXT NOT NULL,                      -- upload | self_upload | comment | reply
    actor_id INTEGER REFERENCES users(id) ON DELETE CASCADE,
    video_id TEXT REFERENCES videos(id) ON DELETE CASCADE,
    comment_id INTEGER REFERENCES comments(id) ON DELETE CASCADE,
    created_at INTEGER NOT NULL DEFAULT (unixepoch() * 1000),
    read_at INTEGER
  );
  CREATE INDEX notifications_user ON notifications(user_id, created_at);
  CREATE TABLE reports (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    user_id INTEGER REFERENCES users(id) ON DELETE SET NULL,
    video_id TEXT REFERENCES videos(id) ON DELETE CASCADE,
    reason TEXT NOT NULL DEFAULT '',
    created_at INTEGER NOT NULL DEFAULT (unixepoch() * 1000)
  );
  `,
  // 2: restored seed catalog (external open-licensed media) + one-off reset of house-channel subscriber offsets
  `
  ALTER TABLE videos ADD COLUMN ext_url TEXT;
  ALTER TABLE videos ADD COLUMN start_at REAL NOT NULL DEFAULT 0;
  ALTER TABLE videos ADD COLUMN captions TEXT;
  ALTER TABLE videos ADD COLUMN seed_thumb TEXT;
  ALTER TABLE videos ADD COLUMN is_seed INTEGER NOT NULL DEFAULT 0;
  CREATE TABLE IF NOT EXISTS meta (key TEXT PRIMARY KEY, value TEXT NOT NULL);
  UPDATE users SET base_subs = 0 WHERE is_seed = 1;
  DELETE FROM subscriptions WHERE channel_id IN (SELECT id FROM users WHERE is_seed = 1)
    AND user_id IN (SELECT id FROM users WHERE is_seed = 1);
  `,
];
