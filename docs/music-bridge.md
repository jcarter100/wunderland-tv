# MUSIC bridge (TV 3.1)

`docs/tv-api.md` was not on a WUNDERLAND MUSIC branch when this release was built. TV calls the contract below on the account origin (`WT.account.tvApi`, already the CORS surface for `tv.wunderland.gg`). If the route is missing, times out, or errors, TV keeps the 3.0 local preview and does not charge anything.

When MUSIC publishes `docs/tv-api.md`, compare it to this file. Paths are all under `/api/tv`.

## Probe

`GET /api/tv/bridge` with credentials.

```json
{ "ok": true, "version": "3.1.0", "wallet": { "balance": 240, "paymentsLive": true }, "push": null }
```

`paymentsLive: true` replaces preview mode. A body with `ok: false`, HTTP 404, or a network error leaves preview mode on.

## Wallet

- `POST /api/tv/bridge/tip` `{ sparks, showId, videoId, to }` → `{ balance, tip }`
- `POST /api/tv/bridge/unlock` `{ videoId, sparks }` → `{ balance, owned: true }`
- `POST /api/tv/bridge/club` `{ channel, tier, sparks }` → `{ balance, member }`

Writes send `X-CSRF-Token`, same as the rest of `/api/tv`.

## Collab

- `GET /api/tv/bridge/collab` → `{ requests, members, shows }`
- `POST /api/tv/bridge/collab/requests` with the request object
- `POST /api/tv/bridge/collab/requests/:id` `{ accept: true|false }`

Shows may include `playbackUrl` (Mux HLS, typically `https://stream.mux.com/<id>.m3u8`).

- `GET /api/tv/bridge/live/:id` → `{ show: { playbackUrl, cohosts, status, videoId, title } }`

Safari plays HLS natively. Other browsers keep the stage file and show the Mux URL. TV does not bundle hls.js.

## Later routes used by 3.2 when present

- `GET /api/tv/bridge/search?q&genre&mood`
- `GET /api/tv/bridge/events` and `POST /api/tv/bridge/events/:id/rsvp`
- `GET /api/tv/bridge/wrapped`
- `push.publicKey` on the probe, for web push. If it is absent, the notification center stays in-app only.

## Offline downloads and CORS

Same-origin files (the demo reel, and anything served by `tv.wunderland.gg`) save with no extra headers.

A file on `music.wunderland.gg` or a CDN must respond to the browser GET with:

```
Access-Control-Allow-Origin: https://tv.wunderland.gg
Access-Control-Allow-Credentials: true
```

Use the credentialed header only for private media. Public files may use `*` if credentials are not sent. Without that header the Download button reports the failure and playback continues from the network. Range requests should be allowed if the host already supports seeking.
