# WUNDERLAND TV

Videos, Snips and channels at **https://tv.wunderland.gg**, built in the visual language of wunderlandcorporation.com. You sign in with your **WUNDERLAND Account**, the same account as music.wunderland.gg. The two sites stay separate: only the account is shared.

## Architecture

- **Front-end (this repo):** a static GitHub Pages site with plain HTML, CSS and JavaScript, no build step, and hash routing. `index.html` loads `js/*.js`.
- **Backend:** the WUNDERLAND server at `https://music.wunderland.gg/api/tv/*`, from the `wunderland-music` repo (`src/lib/tv`, `src/app/api/tv`). TV has its own database and upload storage, separate from Music. Channels link to the WUNDERLAND Account, and TV stores no email or password.
- **Sign-in (`js/account.js`):** talks to `/api/account/sso/*` with `credentials: 'include'`. The session cookie is `Domain=.wunderland.gg`, so signing in or out on either site applies to both. Every write sends the `X-CSRF-Token` header, which is checked against the signed `wl_csrf` cookie.
- **Data store (`js/store.js`):** a synchronous cache of `GET /api/tv/bootstrap`. Writes update the cache optimistically and roll back if the server refuses. Device preferences (theme, volume, autoplay) stay in `localStorage`.
- **Content:** nothing is seeded. There are no sample videos, no fictional channels, and no padded counts. Every view, like and subscriber count is real.
- **Uploads:** sent in resumable 4 MB chunks. The server checks each file with ffprobe, which records the real duration and size and refuses files without a video stream. Limits for now: 40 MB per file, 60 MB per channel, and 150 MB for TV overall, because the server volume is small. Snips must be 90 seconds or shorter.

Older data from the previous browser-only build (localStorage / IndexedDB) is not migrated to the server.

## Version

**3.0.0.** See `CHANGELOG.md` and `#/changelog`. Checks: `npm test` and `npm run lint`.

## Run locally

Run the backend at `http://localhost:3000` with `ACCOUNT_ORIGINS=http://localhost:8080 COOKIE_SECURE=false`. Then serve this folder:

```bash
python3 -m http.server 8080      # → http://localhost:8080 (talks to localhost:3000)
```

To exercise 3.0.0 without that server, open `http://localhost:8080/?demo=1`. The demo is a local catalog (public sample films) and does not replace production. On localhost, a failed bootstrap falls back to the same catalog. Details, flags and the unapplied SQL are in `docs/v3.md`. A Capacitor wrapper is documented in `docs/capacitor.md`.

To point a build at another backend, run `localStorage.WL_ACCOUNT_URL = 'https://…'` in the browser console. `localStorage.WL_MUSIC_URL` overrides WUNDERLAND MUSIC links.

## Hosting

`CNAME` → `tv.wunderland.gg`, and `.nojekyll` makes Pages serve the files untouched. Share links and OG tags use `https://tv.wunderland.gg/`.

## Features

- **Shell:** top bar with a search box that suggests titles, channels, tags and recent searches (arrow keys, Enter, Esc, and removing a history entry all work; `/` focuses the box). Also a Create button, a notifications bell with unread badge and a "mark all read" option, and a profile menu (manage your WUNDERLAND Account, your channel, Studio, theme, settings, shortcuts, sign out). The sidebar collapses: full width, then a mini rail, then an overlay drawer on the watch page and on mobile. It lists Home, Snips, Subscriptions, You, History, Playlists, Your videos, Watch later, Liked videos, your playlists, subscribed channels with new-video dots, and Explore categories (only the categories that have videos).
- **Home:** a ◆ channel ticker, category chips, a card grid (thumbnail, duration, watched-progress bar, channel hexagon, views, relative date), a Snips shelf, hover-to-preview inline playback, and a ⋮ menu on each card. With no videos it shows a "No videos yet" state with an Upload button and the channel list. Every list in the app has its own empty state: Snips, search, channel tabs, Subscriptions, History, Watch later, Liked, playlists and Studio.
- **Watch page:** a custom HTML5 player with:
  - play/pause, a seek bar with buffered range, hover time and chapter tooltip, and gaps between chapters
  - volume, speed (0.25–2×), loop (the subtitles button remains, but no subtitle tracks ship with the site)
  - theater mode, fullscreen, mini-player that keeps playing while you browse
  - an autoplay toggle with an up-next countdown
  - YouTube keyboard shortcuts: `k`/Space, `j`/`l`, arrows, `m`, `f`, `t`, `i`, `c`, `0`–`9`, `<`/`>`, `,`/`.` and Shift+N/P. Press `?` for the full list.

  Around the player:
  - Actions: like/dislike (liked videos go to Liked videos), share modal (copy link, "start at" the current time, embed code), Save to playlist (create one inline) and report.
  - Channel: subscribe (asks before you unsubscribe) with a notification bell setting.
  - Description: expands to show full view count and date; timestamps become seek links and chapter cards.
  - Up-next sidebar with All / From channel / Related filters, and a playlist queue panel (shuffle, loop) when you watch from a playlist. If there's nothing else to watch, the sidebar shows an upload prompt and autoplay simply stops at the end.
  - Watch position is saved and resumed.
- **Comments:** post, reply, like/dislike, sort by Top or Newest, and edit and delete your own comments. On your own uploads you can also pin comments and give them a creator heart.
- **Search:** results include matching channels. Filters cover upload date, type (video, short, channel, playlist), duration, features (subtitles, chapters, new) and sort order (relevance, date, views, rating).
- **Channels:** banner, hexagon avatar, subscribe, and tabs for Home (featured video plus shelves), Videos (sort by Latest, Popular, Oldest), Snips, Playlists and About (stats, joined date, links). You can search within a channel. You can also customize your own channel (name, handle, description).
- **Snips:** vertical snap-scroll feed with autoplay of the visible short, arrow keys or mouse wheel to move, like/dislike, a comments drawer, share, save, subscribe, mute, and a progress line.
- **You pages:**
  - Subscriptions: feed plus a manage page.
  - Library.
  - History: search, remove single entries, clear all, pause history, and clear search history.
  - Watch later and Liked videos.
  - Playlists: create, rename, change visibility, delete, reorder (drag or ↑/↓), remove videos, play all, shuffle, and save a channel's playlist.
- **Upload:** a 3-step dialog.
  1. Pick or drag in a local video.
  2. Enter title, description (timestamps become chapters), category and tags, and choose a thumbnail: three frames captured automatically, or upload your own image. Snips are detected automatically (vertical or square, up to 3 minutes).
  3. Choose visibility (public, unlisted or private).

  The file is stored in IndexedDB, so it survives reloads. It appears on your channel, in feeds, search and notifications.
- **Studio:** channel stats and a table of your videos and shorts with visibility, date, views, comments and like ratio. You can edit a video (details, visibility, re-capture or upload a new thumbnail) and delete it (this also removes the file from IndexedDB).
- **Accounts:** sign in with a **WUNDERLAND Account** (the same account as music.wunderland.gg). Watch history, playlists, comments and uploads stay on this site, in this browser, under that account. Local demo profiles and “add a local account” still work and are labelled “This browser only”.
- **Settings:** Pearl, Graphite (dark) or Match device theme; monochrome thumbnails on/off; ticker; reduce motion; autoplay; subtitles default; hover preview; export your data as JSON; reset.
- **Responsive:** works down to phone width, with a drawer sidebar, an expanding search, a stacked watch page and full-screen Snips.

## Not included, or only partly done

- TV and Music do not share a media library. They share the WUNDERLAND Account, and 3.0.0 adds deep links between them.
- Live is a co-hosted stage, not an ingest server. Premieres and paid videos are a Sparks preview with no card charge. Stories, memberships, ads and push notifications are not in this site.
- No adaptive quality selection. Downloads save a file only when the host allows a cross-origin read. Uploads still play at their original quality.
- No subtitle upload. The subtitles button says "Subtitles unavailable".
- Collab invites, watch time and premiere prices are stored in this browser until the additive TV migration in `docs/migrations/0004_tv_v3.sql` is applied on the server.
- "Share" copies a `https://tv.wunderland.gg/#/…` link. It doesn't post anywhere.

## Credits

Channel names, people and subscriber counts are fictional. The design evokes the Wunderland Corporation style but doesn't reuse its logo or artwork. The WUNDERLAND TV hexagon mark is original.

Fonts are self-hosted under the SIL Open Font License: Sora, DM Sans, Inter, plus Doto, Space Grotesk and Space Mono for the 3.0.0 type.

## Snips

- **Feeds:** a full-screen vertical swipe feed with **For You** and **Following** tabs. For You ranks every public Snip by real engagement (likes, comments, remixes, views) and freshness, shows unseen Snips first, and applies a small daily shuffle. Following shows Snips from channels you subscribe to, newest first.
- **Actions:** like/dislike, a comments drawer, share (the native share sheet where available), copy link, save, subscribe and mute.
- **#hashtags:** in titles and descriptions they link to `#/hashtag/<tag>`.
- **Use sound:** makes a new Snip with another Snip's audio. The server replaces your clip's audio with the original track using ffmpeg and credits the original. Each sound has its own page, `#/sound/<id>`, listing every Snip that uses it.
- **Profile grid:** a channel's Snips tab.
- **Links:** old `#/shorts/...` links redirect to `#/snips/...`.

## Studio

- Video and Snip management: edit details, thumbnails, visibility, delete.
- **Analytics:** views per day for the last 28 days, subscribers, top content, remixes of your sounds, and storage use.
- **Reports queue:** admins only. Dismiss a report or remove the video.

## Not built yet

- Duets (side-by-side compositing).
- Real live ingest. 3.0.0 has a co-hosted stage (a video, tips, co-hosts), not a stream server.
- Card charging inside TV. Sparks tips and paid videos are a preview unless the TV API reports `paymentsLive`. Real Sparks stay on WUNDERLAND MUSIC.
- Captions upload, and transcoding to multiple qualities: files play as uploaded.
- Large uploads: these need more storage or a video service such as Mux.
- Server-side collab, watch-time and premiere columns. The additive SQL is `docs/migrations/0004_tv_v3.sql` for the Music repo to append. This site keeps those records in the browser until then.
