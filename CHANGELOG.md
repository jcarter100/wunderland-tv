# WUNDERLAND TV changelog

## 3.1.0 — 2026-12-11

Connected.

- Sparks tips, paid videos and premieres use the WUNDERLAND MUSIC wallet when `GET /api/tv/bridge` answers. If it does not, the 3.0 preview stays and nothing is charged.
- Collab requests, members and co-hosted shows sync through `/api/tv/bridge/collab` when MUSIC accepts them.
- A co-hosted show plays the Mux `playbackUrl` when the browser can play HLS. Otherwise the stage file plays and the URL is shown.
- Offline downloads still require the video host to send `Access-Control-Allow-Origin` for this site. See `docs/music-bridge.md`.
- Capacitor store icons, splash, and signing placeholders. See `docs/capacitor.md`.

## 3.0.0 — 2026-12-11

The video desk.

- Installable PWA, app-like mobile layout, offline downloads of saved videos, picture-in-picture and Media Session controls. A Capacitor scaffold is in `capacitor/` with build steps in `docs/capacitor.md`.
- Personalized home: Continue watching, Because you watched, and new uploads from channels you follow.
- Studio analytics: views and watch time over 28 days, audience sources, top videos, and Sparks earnings when the preview is on.
- Monetization preview: tip a live desk, and paid or premiere videos. TV does not charge a card. Real Sparks stay on WUNDERLAND MUSIC. See `docs/v3.md`.
- Deep links with WUNDERLAND MUSIC, including Listen on WUNDERLAND MUSIC for music videos. The link remains if Music is down.
- Collab: shared playlists, co-hosted live desks, and creator-to-creator requests. Stored on this browser until the TV server has the additive tables.
- Nothing-style pass: dot-matrix display type, monochrome with a red accent, glyph marks, a dark-mode toggle that can follow the system, and a cleaner player.

## 2.0.0 — 2026-11-01

- Sign in with the WUNDERLAND Account used by Music.
- Snips, sounds, and Studio view counts for 28 days.
- Video data is served by the TV API on the Music server.
