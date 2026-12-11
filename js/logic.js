/* WUNDERLAND TV 3.0 pure logic. No DOM. Shared by the site and node tests. */
(function (factory) {
  const api = factory();
  if (typeof module === 'object' && module.exports) module.exports = api;
  if (typeof window !== 'undefined') {
    window.WT = window.WT || {};
    window.WT.logic = api;
  }
})(function () {
  const VERSION = '3.2.0';
  const DAY = 86400000;
  const SOURCES = ['home', 'search', 'subs', 'watch', 'music', 'direct', 'external'];
  const SAMPLE = '/assets/demo/reel.mp4';

  function emptySources() {
    const o = {};
    SOURCES.forEach((k) => { o[k] = 0; });
    return o;
  }

  function thumb(title, ink, paper) {
    const t = String(title || '').replace(/[<>&]/g, '');
    const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="640" height="360"><rect width="100%" height="100%" fill="${paper}"/><g fill="${ink}">${Array.from({ length: 5 }, (_, y) => Array.from({ length: 8 }, (_, x) => `<circle cx="${48 + x * 28}" cy="${48 + y * 22}" r="${(x + y) % 3 === 0 ? 3.2 : 1.4}"/>`).join('')).join('')}</g><text x="40" y="300" fill="${ink}" font-family="ui-monospace,monospace" font-size="28">${t.slice(0, 28)}</text></svg>`;
    return 'data:image/svg+xml,' + encodeURIComponent(svg);
  }

  function buildShelves({ videos, mine, now = Date.now() }) {
    if (!mine) return [];
    const list = videos || [];
    const byId = new Map(list.map((v) => [v.id, v]));
    const shelves = [];
    const cont = [];
    for (const h of mine.history || []) {
      const v = byId.get(h.id);
      if (!v || v.short || v.visibility !== 'public') continue;
      const dur = h.dur || v.duration || 0;
      if (!dur) continue;
      const p = h.pos / dur;
      if (p > 0.03 && p < 0.92) cont.push(v);
      if (cont.length >= 8) break;
    }
    if (cont.length) shelves.push({ id: 'continue', title: 'Continue watching', items: cont });

    const subs = new Set(mine.subs || []);
    const watched = new Set((mine.history || []).map((h) => h.id));
    const fresh = list.filter((v) => subs.has(v.ch) && v.visibility === 'public' && !v.short && (now - v.published) < 21 * DAY && !watched.has(v.id))
      .sort((a, b) => b.published - a.published).slice(0, 8);
    if (fresh.length) shelves.push({ id: 'subs', title: 'New from channels you follow', items: fresh });

    const seed = (mine.history || []).map((h) => byId.get(h.id)).find((v) => v && !v.short);
    if (seed) {
      const skip = new Set([seed.id].concat(cont.map((v) => v.id)));
      const because = similarVideos(seed, list, { limit: 8, exclude: skip });
      if (because.length) shelves.push({ id: 'because', title: 'Because you watched ' + seed.title, seedId: seed.id, items: because });
    }
    return shelves;
  }

  function similarVideos(seed, videos, opts) {
    opts = opts || {};
    const limit = opts.limit || 8;
    const exclude = opts.exclude || new Set();
    const tags = new Set(seed.tags || []);
    return (videos || []).filter((v) => v && !exclude.has(v.id) && !v.short && v.visibility === 'public').map((v) => {
      let s = 0;
      if (v.ch === seed.ch) s += 3;
      if (v.cat === seed.cat) s += 2;
      s += (v.tags || []).filter((t) => tags.has(t)).length;
      return { v, s };
    }).filter((x) => x.s > 0).sort((a, b) => b.s - a.s || b.v.views - a.v.views).slice(0, limit).map((x) => x.v);
  }

  function dayKey(ts) { return new Date(ts).toISOString().slice(0, 10); }

  function fillDays(viewMap, watchMap, now, n) {
    n = n || 28;
    const out = [];
    for (let i = n - 1; i >= 0; i--) {
      const day = dayKey(now - i * DAY);
      out.push({ day, views: viewMap[day] || 0, watch: watchMap[day] || 0 });
    }
    return out;
  }

  function analyticsModel({ days, watchByVideo, videos, sources, tips, unlocks, now }) {
    now = now || Date.now();
    const viewMap = {};
    (days || []).forEach((d) => { viewMap[d.day] = (viewMap[d.day] || 0) + (d.views || 0); });
    const ids = new Set((videos || []).map((v) => v.id));
    const watchMap = {};
    const byVideo = watchByVideo || {};
    Object.keys(byVideo).forEach((id) => {
      if (ids.size && !ids.has(id)) return;
      const daysFor = byVideo[id] || {};
      Object.keys(daysFor).forEach((day) => { watchMap[day] = (watchMap[day] || 0) + (daysFor[day] || 0); });
    });
    const series = fillDays(viewMap, watchMap, now, 28);
    const src = emptySources();
    Object.keys(sources || {}).forEach((k) => { if (src[k] != null) src[k] = sources[k] || 0; });
    const top = (videos || []).slice().sort((a, b) => b.views - a.views || b.published - a.published).slice(0, 8);
    const tipSparks = (tips || []).reduce((s, t) => s + (t.sparks || 0), 0);
    const unlockSparks = (unlocks || []).reduce((s, t) => s + (t.sparks || 0), 0);
    return {
      series,
      sources: src,
      top,
      earningsSparks: tipSparks + unlockSparks,
      tipSparks,
      unlockSparks,
      watchSeconds: series.reduce((s, d) => s + d.watch, 0),
      views28: series.reduce((s, d) => s + d.views, 0),
    };
  }

  function chartPoints(series, key, w, h) {
    w = w || 640; h = h || 140;
    const vals = series.map((s) => s[key] || 0);
    const max = Math.max(1, ...vals);
    const step = vals.length > 1 ? w / (vals.length - 1) : w;
    const pts = vals.map((n, i) => [(i * step), (h - 8) - (n / max) * (h - 16)]);
    return { max, vals, pts, w, h };
  }

  function bumpSource(sources, key) {
    const next = Object.assign(emptySources(), sources || {});
    if (next[key] == null) next.direct += 1;
    else next[key] += 1;
    return next;
  }

  function classifyLanding({ hash, referrer, musicHost }) {
    const path = String(hash || '').replace(/^#/, '');
    let host = '';
    try { host = referrer ? new URL(referrer).hostname : ''; } catch (e) { host = ''; }
    const musicName = musicHost ? String(musicHost).replace(/^https?:\/\//, '').split('/')[0].split(':')[0] : 'music.wunderland.gg';
    if (host && (host === musicName || host.endsWith('.wunderland.gg') && host.indexOf('music') === 0)) return 'music';
    if (host && host !== 'tv.wunderland.gg' && host !== 'localhost' && host !== '127.0.0.1') return 'external';
    if (path.startsWith('/results')) return 'search';
    if (path.startsWith('/subscriptions')) return 'subs';
    if (path.startsWith('/watch') || path.startsWith('/snips') || path.startsWith('/live')) return 'watch';
    if (path === '/' || path === '' || path.startsWith('/home')) return 'home';
    return 'direct';
  }

  function addWatchSeconds(watchByVideo, videoId, day, seconds) {
    const n = Math.max(0, Math.round(seconds));
    const next = Object.assign({}, watchByVideo || {});
    if (!videoId || !n) return next;
    const cur = Object.assign({}, next[videoId] || {});
    cur[day] = (cur[day] || 0) + n;
    next[videoId] = cur;
    return next;
  }

  function monetizationState({ config, preview }) {
    const server = !!(config && (config.monetization || config.sparks));
    const paymentsLive = !!(config && config.paymentsLive);
    const on = server || !!preview || paymentsLive;
    return { on, paymentsLive, preview: on && !paymentsLive, server };
  }

  function applyTip({ balance, amount }) {
    amount = Math.round(Number(amount));
    if (!Number.isFinite(amount) || amount < 1 || amount > 10000) return { ok: false, error: 'Tip must be between 1 and 10,000 Sparks.' };
    if ((balance || 0) < amount) return { ok: false, error: 'Not enough Sparks.' };
    return { ok: true, balance: balance - amount, amount };
  }

  function applyUnlock({ balance, price, owned }) {
    if (owned) return { ok: true, balance, amount: 0, owned: true };
    price = Math.round(Number(price) || 0);
    if (price <= 0) return { ok: true, balance, amount: 0, owned: true };
    if ((balance || 0) < price) return { ok: false, error: 'Not enough Sparks to unlock this video.' };
    return { ok: true, balance: balance - price, amount: price, owned: true };
  }

  function lockState(video, { flagOn, owned, now }) {
    if (!flagOn || !video) return null;
    const access = video.access || 'free';
    if (access === 'free' || owned) return null;
    if (access === 'premiere') {
      if (video.premiereAt && now < video.premiereAt) return 'upcoming';
      return null;
    }
    if (access === 'paid') return 'paid';
    return null;
  }

  function createRequest({ requests, from, to, kind, note, id, now, showId }) {
    if (!from || !to || from === to) return { ok: false, error: 'Pick another channel.' };
    if (!['playlist', 'live', 'video'].includes(kind)) return { ok: false, error: 'Unknown collab type.' };
    const list = requests || [];
    if (list.some((r) => r.from === from && r.to === to && r.kind === kind && r.status === 'pending')) return { ok: false, error: 'A request is already waiting.' };
    const rec = { id, from, to, kind, note: String(note || '').slice(0, 280), status: 'pending', at: now || Date.now(), showId: showId || null };
    return { ok: true, request: rec, requests: list.concat(rec) };
  }

  function respondRequest({ requests, id, accept, actor }) {
    const list = requests || [];
    const i = list.findIndex((r) => r.id === id);
    if (i < 0) return { ok: false, error: 'Request not found.' };
    const r = list[i];
    if (r.to !== actor && r.from !== actor) return { ok: false, error: 'Only the people on this request can update it.' };
    if (r.status !== 'pending') return { ok: false, error: 'This request is already ' + r.status + '.' };
    if (accept && actor !== r.to) return { ok: false, error: 'Only the recipient can accept.' };
    const status = accept ? 'accepted' : (actor === r.from ? 'cancelled' : 'declined');
    const next = list.slice();
    next[i] = Object.assign({}, r, { status });
    return { ok: true, request: next[i], requests: next };
  }

  function applyAccepted(request, shows, members) {
    const nextShows = (shows || []).map((s) => Object.assign({}, s, { cohosts: (s.cohosts || []).slice() }));
    const nextMembers = {};
    Object.keys(members || {}).forEach((k) => { nextMembers[k] = (members[k] || []).slice(); });
    if (!request || request.status !== 'accepted') return { shows: nextShows, members: nextMembers };
    if (request.kind === 'live' && request.showId) {
      const show = nextShows.find((s) => s.id === request.showId);
      if (show && !show.cohosts.includes(request.from)) show.cohosts.push(request.from);
    }
    if (request.kind === 'playlist' && request.playlistId) {
      const arr = nextMembers[request.playlistId] || [];
      if (!arr.some((m) => m.ch === request.from)) arr.push({ ch: request.from, role: 'editor', status: 'active' });
      nextMembers[request.playlistId] = arr;
    }
    return { shows: nextShows, members: nextMembers };
  }

  function canEditPlaylist({ isOwner, playlistId, members, meCh }) {
    if (isOwner) return true;
    return (members && members[playlistId] || []).some((m) => m.ch === meCh && m.role === 'editor' && m.status === 'active');
  }

  function musicOrigin(custom, hostname) {
    if (custom) return String(custom).replace(/\/$/, '');
    if (hostname === 'localhost' || hostname === '127.0.0.1') return 'http://localhost:3000';
    return 'https://music.wunderland.gg';
  }

  function musicListenUrl(origin, query) {
    const q = query && query.isrc ? null : (query && (query.q || query.query)) || '';
    if (query && query.isrc) return origin + '/catalog/track/' + encodeURIComponent(query.isrc);
    return origin + '/search?q=' + encodeURIComponent(q) + '&type=tracks';
  }

  function musicNote(probe) {
    if (!probe || probe.ok) return '';
    return 'WUNDERLAND MUSIC is unreachable right now. The link stays here and opens when it is back.';
  }

  function isMusicVideo(v) {
    if (!v) return false;
    if (v.musicQuery || v.musicIsrc) return true;
    return v.cat === 'Music';
  }

  function unlockMismatch(body, message) {
    const text = (body && body.error) || message || '';
    const fromField = body && (body.priceSparks != null ? body.priceSparks : body.price_sparks);
    const parsed = /costs\s+(\d+)\s+Sparks/i.exec(String(text));
    const price = Number.isFinite(Number(fromField)) ? Number(fromField) : (parsed ? Number(parsed[1]) : null);
    if (price == null) return null;
    return { price, message: text || ('This video costs ' + price + ' Sparks.') };
  }

  function interpretBridge(body) {
    if (!body || typeof body !== 'object' || body.ok === false) return { connected: false, paymentsLive: false, balance: null, push: null, version: '' };
    const wallet = body.wallet || {};
    const balance = Number(wallet.balance);
    return {
      connected: true,
      paymentsLive: !!wallet.paymentsLive,
      balance: Number.isFinite(balance) ? balance : null,
      push: body.push && body.push.publicKey ? { publicKey: String(body.push.publicKey) } : null,
      version: body.version || '',
    };
  }

  function pickPlayback(show, canNativeHls) {
    const stage = (show && (show.fallbackUrl || show.stageUrl)) || '';
    const url = show && show.playbackUrl ? String(show.playbackUrl) : '';
    if (!url) return { src: stage, mode: 'stage', playbackUrl: '' };
    const hls = /\.m3u8(\?|$)/i.test(url);
    if (!hls || canNativeHls) return { src: url, mode: 'mux', playbackUrl: url };
    return { src: stage, mode: 'mux-unsupported', playbackUrl: url };
  }

  function downloadCors(pageOrigin, mediaUrl) {
    let mediaOrigin = '';
    try { mediaOrigin = mediaUrl ? new URL(mediaUrl, pageOrigin).origin : pageOrigin; } catch (e) { mediaOrigin = ''; }
    if (!mediaOrigin || mediaOrigin === pageOrigin) return { sameOrigin: true, note: '' };
    return {
      sameOrigin: false,
      note: 'Offline save needs the video host (' + mediaOrigin + ') to send Access-Control-Allow-Origin: ' + pageOrigin + '. Add Access-Control-Allow-Credentials: true when the file is private. A CDN must allow GET from tv.wunderland.gg, not only music.wunderland.gg.',
    };
  }

  function mergeCollab(local, remote) {
    const base = local || { requests: [], members: {}, shows: [] };
    if (!remote) return { requests: base.requests || [], members: base.members || {}, shows: base.shows || [], source: 'local' };
    return {
      requests: Array.isArray(remote.requests) ? remote.requests : (base.requests || []),
      members: remote.members && typeof remote.members === 'object' ? remote.members : (base.members || {}),
      shows: Array.isArray(remote.shows) ? remote.shows : (base.shows || []),
      source: 'music',
    };
  }

  function createDemoState(now) {
    now = now || Date.now();
    const ink = '#111111';
    const paper = '#ecece8';
    const vid = (o) => Object.assign({
      visibility: 'public', short: false, tags: [], likes: 12, dislikes: 1, comments: 1, width: 1280, height: 720, url: SAMPLE,
      access: 'free', price: 0, premiereAt: 0, musicQuery: '', owner: 'u_ada', fileName: 'demo.mp4', remixOf: null, sound: '',
    }, o, { thumb: o.thumb || thumb(o.title, ink, paper) });
    const videos = [
      vid({ id: 'v_bunny', title: 'Glasshouse reel', desc: 'A film still in progress. The long take holds the room.', cat: 'Cinema', tags: ['film', 'glass'], duration: 596, views: 1840, published: now - 10 * DAY, ch: 'ch_ada' }),
      vid({ id: 'v_tears', title: 'Night Signal', desc: 'A music video. Listen across on WUNDERLAND MUSIC.', cat: 'Music', tags: ['music', 'signal'], duration: 734, views: 4200, likes: 380, published: now - 4 * DAY, ch: 'ch_ada', musicQuery: 'Night Signal' }),
      vid({ id: 'v_paid', title: 'Paid transmission', desc: 'A paid video. Unlock with Sparks.', cat: 'Sci-Fi', tags: ['paid', 'signal'], duration: 888, views: 640, likes: 44, published: now - 6 * DAY, ch: 'ch_ada', access: 'paid', price: 40 }),
      vid({ id: 'v_prem', title: 'Premiere: Red hour', desc: 'Scheduled premiere. Playback opens when the hour hits.', cat: 'Cinema', tags: ['premiere'], duration: 653, views: 80, published: now - 1 * DAY, ch: 'ch_ada', access: 'premiere', premiereAt: now + 3 * DAY }),
      vid({ id: 'v_snip', title: 'Dot test', desc: 'A vertical Snip. #signal', cat: 'Animation', tags: ['snip'], duration: 15, views: 900, short: true, width: 720, height: 1280, published: now - 2 * DAY, ch: 'ch_ada' }),
      vid({ id: 'v_nova1', title: 'New from Nova', desc: 'Just uploaded for subscribers.', cat: 'Nature', tags: ['nature'], duration: 15, views: 220, published: now - 1 * DAY, ch: 'ch_nova', owner: 'u_nova' }),
      vid({ id: 'v_nova2', title: 'Field notes', desc: 'Older Nova film.', cat: 'Nature', tags: ['nature'], duration: 15, views: 1100, published: now - 40 * DAY, ch: 'ch_nova', owner: 'u_nova' }),
      vid({ id: 'v_hex', title: 'Archive drop 09', desc: 'Fresh from a channel you follow.', cat: 'Archive', tags: ['archive'], duration: 15, views: 90, published: now - 2 * DAY, ch: 'ch_hex', owner: 'u_hex' }),
      vid({ id: 'v_blaze', title: 'Because trailer', desc: 'Same shelf as the film you finished.', cat: 'Cinema', tags: ['film'], duration: 15, views: 500, published: now - 8 * DAY, ch: 'ch_desk', owner: 'u_desk' }),
      vid({ id: 'v_private', title: 'Desk private cut', desc: 'Only on your channel.', cat: 'Behind the scenes', tags: ['private'], duration: 15, views: 3, visibility: 'private', published: now - 1 * DAY, ch: 'ch_ada' }),
      vid({ id: 'v_club', title: 'Members desk', desc: 'A members-only cut.', cat: 'Cinema', tags: ['club'], duration: 15, views: 40, published: now - 1 * DAY, ch: 'ch_ada', access: 'members' }),
    ];
    const channels = [
      { id: 'ch_ada', name: 'Ada Glyph', handle: '@adaglyph', mono: 'AG', subs: 1280, videoCount: 6, verified: true, desc: 'House channel for the 3.0.0 demo. Films, music videos, premieres.', banner: 3, joined: now - 400 * DAY, links: ['music.wunderland.gg'], location: 'Wunderland' },
      { id: 'ch_nova', name: 'Nova Reel', handle: '@novareel', mono: 'NR', subs: 860, videoCount: 2, verified: false, desc: 'Nature reels.', banner: 1, joined: now - 200 * DAY, links: [], location: '' },
      { id: 'ch_hex', name: 'Hex Archive', handle: '@hexarchive', mono: 'HX', subs: 2400, videoCount: 1, verified: true, desc: 'The archive.', banner: 5, joined: now - 800 * DAY, links: [], location: '' },
      { id: 'ch_desk', name: 'Music Desk', handle: '@musicdesk', mono: 'MD', subs: 540, videoCount: 1, verified: false, desc: 'Trailers and cues.', banner: 0, joined: now - 90 * DAY, links: ['https://music.wunderland.gg'], location: '' },
    ];
    const history = [
      { id: 'v_tears', t: now - 3600e3, pos: 734, dur: 734 },
      { id: 'v_bunny', t: now - 7200e3, pos: 140, dur: 596 },
    ];
    const watch = {};
    for (let i = 0; i < 28; i++) {
      const day = dayKey(now - i * DAY);
      watch.v_bunny = watch.v_bunny || {};
      watch.v_tears = watch.v_tears || {};
      watch.v_bunny[day] = 400 + ((i * 37) % 900);
      watch.v_tears[day] = 200 + ((i * 19) % 500);
    }
    const days = [];
    for (let i = 0; i < 28; i++) days.push({ day: dayKey(now - i * DAY), views: 20 + ((i * 13) % 80) });
    const me = { id: 'u_ada', name: 'Ada Glyph', handle: '@adaglyph', ch: 'ch_ada', role: 'user', mono: 'AG' };
    const mine = {
      subs: ['ch_nova', 'ch_hex'],
      bells: { ch_nova: 'personalized', ch_hex: 'all' },
      liked: ['v_tears'],
      disliked: [],
      history,
      historyPaused: false,
      searches: ['signal', 'premiere'],
      watchLater: ['v_hex'],
      hidden: [],
      playlists: [{ id: 'pl_signal', name: 'Night desk', vis: 'public', desc: 'Shared with Nova Reel.', items: ['v_tears', 'v_bunny', 'v_blaze'], updated: now - DAY }],
      savedPlaylists: [],
    };
    return {
      v: 1,
      now,
      me,
      savedMe: me,
      savedMine: JSON.parse(JSON.stringify(mine)),
      channels,
      videos,
      playlists: [{ id: 'pl_nova', name: 'Field list', vis: 'public', desc: '', items: ['v_nova1', 'v_nova2'], ch: 'ch_nova', ownerId: 'u_nova', updated: now - 2 * DAY }],
      mine,
      notifications: [{ id: 'n1', unread: true, text: 'Nova Reel uploaded New from Nova', ts: now - 5 * 3600e3, chId: 'ch_nova', vid: 'v_nova1' }],
      comments: { v_bunny: [{ id: 'c1', parent: null, text: 'The long take holds.', ts: now - 2 * DAY, likes: 3, likesShown: 3, vote: 0, pinned: false, hearted: true, edited: false, author: { id: 'u_nova', handle: '@novareel', ch: 'ch_nova', mono: 'NR' } }] },
      config: { maxUploadMb: 40, snipMaxSeconds: 90, chunkBytes: 4194304, monetization: false, paymentsLive: false, version: VERSION },
      shows: [{ id: 'show_night', title: 'Night Signal — live desk', host: 'ch_ada', cohosts: ['ch_nova'], status: 'live', videoId: 'v_tears', viewers: 86 }],
      requests: [{ id: 'req_hex', from: 'ch_hex', to: 'ch_ada', kind: 'live', note: 'Co-host the red hour.', status: 'pending', at: now - 8 * 3600e3, showId: 'show_night', playlistId: null }],
      members: { pl_signal: [{ ch: 'ch_nova', role: 'editor', status: 'active' }] },
      sparks: 240,
      owned: [],
      tips: [{ id: 'tip1', showId: 'show_night', from: 'ch_nova', to: 'ch_ada', sparks: 25, at: now - 2 * DAY }, { id: 'tip2', showId: 'show_night', from: 'ch_hex', to: 'ch_ada', sparks: 10, at: now - DAY }],
      unlocks: [{ id: 'un1', videoId: 'v_paid', sparks: 40, at: now - 3 * DAY }],
      watch,
      days,
      sources: { home: 42, search: 18, subs: 27, watch: 15, music: 9, direct: 11, external: 4 },
      preview: true,
      signedIn: true,
    };
  }

  return {
    VERSION, DAY, SOURCES, emptySources, thumb, buildShelves, similarVideos, dayKey, fillDays, analyticsModel, chartPoints,
    bumpSource, classifyLanding, addWatchSeconds, monetizationState, applyTip, applyUnlock, lockState,
    createRequest, respondRequest, applyAccepted, canEditPlaylist, musicOrigin, musicListenUrl, musicNote, isMusicVideo, createDemoState,
    interpretBridge, pickPlayback, downloadCors, mergeCollab, unlockMismatch,
  };
});
