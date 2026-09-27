# WUNDERLAND TV

A video platform with YouTube's core features, built in the visual language of **wunderlandcorporation.com**. Everything is pearl and graphite, with Sora display type, square corners, uppercase tracked labels, hexagon marks, a ◆ ticker and monochrome imagery.

Built to be hosted at **https://tv.wunderland.gg**. It's a static front-end app: plain HTML, CSS and JavaScript with no build step and no dependencies. All state lives in the browser. Settings, accounts, subscriptions, history, playlists and comments are stored in `localStorage` (key `wunderlandtv.v1`). Data saved under the key from before the rename (`wundertube.v1`) is copied forward automatically, and the old key is left in place. Uploaded video files are stored in IndexedDB. The database keeps its original name, `wundertube`, so earlier uploads stay readable.

## Run it

Serve the folder with any static server, then open the printed URL:

```bash
cd wunderland-tv
python3 -m http.server 8080      # → http://localhost:8080
# or
npx serve .                      # → http://localhost:3000
```

**Opening `index.html` directly (file://)** works in Chrome and Edge. It was tested: fonts, localStorage, IndexedDB uploads and streaming playback all work. Other browsers handle file:// storage less predictably (Firefox isolates storage per file, and Safari may restrict it), so serving the folder is still recommended. It uses hash routing, so no rewrite rules are needed.

You need an internet connection because the seed videos stream from their public hosts. Uploaded videos play offline.

## Hosting (GitHub Pages at tv.wunderland.gg)

This folder deploys as-is:

- `CNAME` contains `tv.wunderland.gg`, which tells GitHub Pages to use that custom domain.
- `.nojekyll` makes GitHub Pages serve the files untouched, without Jekyll processing.
- Push the folder's contents to the root of the Pages branch, then add a DNS `CNAME` record pointing `tv` → `<your-user>.github.io`.

Share links, the embed code, the canonical tag and the Open Graph/Twitter tags all use the absolute base `https://tv.wunderland.gg/`, set in `js/core.js` as `WT.SITE.url`. Everything else uses relative paths, so the site works on any host or path, including localhost. The social preview image is `assets/og-image.jpg` (1200×630).

## Features

- **Shell:** top bar with a search box that suggests titles, channels, tags and recent searches (arrow keys, Enter, Esc, and removing a history entry all work; `/` focuses the box). Also a Create button, a notifications bell with unread badge and a "mark all read" option, and a profile menu (switch or add accounts, your channel, Studio, theme, settings, shortcuts, sign out). The sidebar collapses: full width, then a mini rail, then an overlay drawer on the watch page and on mobile. It lists Home, Shorts, Subscriptions, You, History, Playlists, Your videos, Watch later, Liked videos, your playlists, subscribed channels with new-video dots, and Explore categories.
- **Home:** a ◆ channel ticker, category chips (plus Recently uploaded, Watched and New to you), a card grid showing thumbnail, duration, watched-progress bar, channel hexagon, views and relative date, a Shorts shelf, hover-to-preview inline playback, and a ⋮ menu on each card (Watch later, Save to playlist, Share, Not interested, Go to channel).
- **Watch page:** a custom HTML5 player with:
  - play/pause, a seek bar with buffered range, hover time and chapter tooltip, and gaps between chapters
  - volume, speed (0.25–2×), subtitles (real English subtitles for *Sintel* and *Tears of Steel*), loop
  - theater mode, fullscreen, mini-player that keeps playing while you browse
  - an autoplay toggle with an up-next countdown
  - YouTube keyboard shortcuts: `k`/Space, `j`/`l`, arrows, `m`, `f`, `t`, `i`, `c`, `0`–`9`, `<`/`>`, `,`/`.` and Shift+N/P. Press `?` for the full list.

  Around the player:
  - Actions: like/dislike (liked videos go to Liked videos), share modal (copy link, "start at" the current time, embed code), Save to playlist (create one inline), transcript and report.
  - Channel: subscribe (asks before you unsubscribe) with a notification bell setting.
  - Description: expands to show full view count and date; timestamps become seek links and chapter cards.
  - Up-next sidebar with All / From channel / Related filters, and a playlist queue panel (shuffle, loop) when you watch from a playlist.
  - Watch position is saved and resumed.
- **Comments:** post, reply, like/dislike, sort by Top or Newest, edit and delete your own comments, pinned comments, and a creator heart. On your own uploads you can pin and heart comments. Comment on a seed video and a simulated "creator hearted your comment" notification arrives.
- **Search:** results include matching channels. Filters cover upload date, type (video, short, channel, playlist), duration, features (subtitles, chapters, new) and sort order (relevance, date, views, rating).
- **Channels:** banner, hexagon avatar, subscribe, and tabs for Home (featured video plus shelves), Videos (sort by Latest, Popular, Oldest), Shorts, Playlists and About (stats, joined date, links). You can search within a channel. You can also customize your own channel (name, handle, description).
- **Shorts:** vertical snap-scroll feed with autoplay of the visible short, arrow keys or mouse wheel to move, like/dislike, a comments drawer, share, save, subscribe, mute, and a progress line.
- **You pages:**
  - Subscriptions: feed plus a manage page.
  - Library.
  - History: search, remove single entries, clear all, pause history, and clear search history.
  - Watch later and Liked videos.
  - Playlists: create, rename, change visibility, delete, reorder (drag or ↑/↓), remove videos, play all, shuffle, and save a channel's playlist.
- **Upload:** a 3-step dialog.
  1. Pick or drag in a local video.
  2. Enter title, description (timestamps become chapters), category and tags, and choose a thumbnail: three frames captured automatically, or upload your own image. Shorts are detected automatically (vertical or square, up to 3 minutes).
  3. Choose visibility (public, unlisted or private).

  The file is stored in IndexedDB, so it survives reloads. It appears on your channel, in feeds, search and notifications.
- **Studio:** channel stats and a table of your videos and shorts with visibility, date, views, comments and like ratio. You can edit a video (details, visibility, re-capture or upload a new thumbnail) and delete it (this also removes the file from IndexedDB).
- **Accounts:** three local demo profiles plus "add account". Each has its own subscriptions, history, playlists and ratings. Signed-out mode shows sign-in prompts.
- **Settings:** Pearl, Graphite (dark) or Match device theme; monochrome thumbnails on/off; ticker; reduce motion; autoplay; subtitles default; hover preview; export your data as JSON; reset.
- **Responsive:** works down to phone width, with a drawer sidebar, an expanding search, a stacked watch page and full-screen Shorts.

## Not included, or only partly done

- No real backend. Accounts, comments, likes and view counts are local to this browser, and "other users" are simulated.
- No live streaming, Premieres, Stories, community posts, memberships, monetization, ads, or real push/email notifications.
- No adaptive or quality selection (each seed video is one 480p stream) and no downloads.
- Subtitles exist only for *Sintel* and *Tears of Steel*. Other videos show "Subtitles unavailable".
- Shorts are landscape sources center-cropped to 9:16. A few "excerpt" entries reuse a full film with a start offset.
- "Share" copies a `https://tv.wunderland.gg/#/…` link. It doesn't post anywhere. Links only resolve once the site is deployed there, and any data they point at (uploads, playlists, comments) exists only in the browser that created it.

## Media credits

All seed videos are freely licensed or public domain and stream from their public hosts (Wikimedia Commons, Internet Archive, download.blender.org, MDN, W3C, test-videos.co.uk, w3schools). Each video's description carries its credit line. The main sources:

- Blender Foundation open movies (CC BY / CC BY-SA): *Sintel*, *Tears of Steel*, *Elephants Dream*, *Big Buck Bunny*, *Cosmos Laundromat*, *Spring*, *Glass Half*, *Coffee Run*, *Sprite Fright*, *Caminandes 1–3*, *Agent 327*, *WING IT!*, *Charge*, *HERO*, *The Daily Dweebs*, plus official trailers.
- Public domain: *To Spring* (1936), Tacoma Narrows Bridge collapse (1940), NASA SVS AWE timelapse.
- CC0: MDN sample clips (flower, friday).

The *Sintel* and *Tears of Steel* English subtitles are the official Blender Foundation subtitle files (CC BY 3.0), converted from SRT.

Channel names, people, comments and view counts are fictional. The design evokes the Wunderland Corporation style but doesn't reuse its logo or artwork. The WUNDERLAND TV hexagon mark is original.

Fonts are self-hosted: Sora, DM Sans and Inter, all under the SIL Open Font License.
