/* WUNDERLAND TV store: all state lives in localStorage (key wunderlandtv.v1, copied forward from wundertube.v1; schema v2); uploaded video files live in IndexedDB. */
(function (WT) {
  const { uid, hashStr, DAY } = WT.u;
  const KEY = 'wunderlandtv.v1';
  const IDB_NAME = 'wundertube'; // kept from the pre-rename build so uploaded files stay readable
  const OLD_KEYS = ['wundertube.v1']; // pre-rename key: copied forward once, never deleted (its v1 seed data is stripped below)
  try { if (!localStorage.getItem(KEY)) { for (const k of OLD_KEYS) { const old = localStorage.getItem(k); if (old) { localStorage.setItem(KEY, old); break; } } } } catch (e) { /* storage unavailable */ }
  const D = window.WT_DATA;
  const VERSION = 2; // v2: seed videos removed; v1 data is migrated by migrateV1() below
  const BASE = Date.now();

  function newUser(id) {
    return { subs: [], bells: {}, liked: [], disliked: [], watchLater: [], history: [], historyPaused: false, searches: [], playlists: [], savedPlaylists: [], commentVotes: {}, notifRead: [], hidden: [], shortLikes: [] };
  }
  function freshState() {
    const accounts = [
      { id: 'acc1', name: 'Operator One', handle: '@operator.one', mono: 'O1', desc: 'Watching everything, carefully.', created: BASE - 400 * DAY },
      { id: 'acc2', name: 'Pearl Archivist', handle: '@pearl.archivist', mono: 'PA', desc: 'Keeper of lists.', created: BASE - 200 * DAY },
      { id: 'acc3', name: 'Graphite Critic', handle: '@graphite.critic', mono: 'GC', desc: 'Two stars. Would watch again.', created: BASE - 90 * DAY },
    ];
    const users = { acc1: newUser(), acc2: newUser(), acc3: newUser() };
    users.acc1.subs = ['wl-pictures', 'hexagon', 'llama', 'signals'];
    users.acc1.bells = { 'wl-pictures': 'all', hexagon: 'all', llama: 'personalized', signals: 'personalized' };
    users.acc2.subs = ['pearl', 'ledger', 'monolith'];
    users.acc3.subs = ['graphite', 'wl-pictures'];
    return { v: VERSION, accounts, current: 'acc1', users,
      settings: { theme: 'pearl', autoplay: true, captions: false, speed: 1, volume: 0.8, muted: false, sidebarMini: false, reduceMotion: false, hoverPreview: true, grayscale: true, ticker: true },
      stats: {}, comments: {}, deletedComments: [], hearts: {}, pins: {}, uploads: [], notifications: [], chSubDelta: {}, channelEdits: {} };
  }
  let S;
  try { S = JSON.parse(localStorage.getItem(KEY)); } catch (e) { S = null; }
  let migrated = false;
  if (S && S.v === 1) { try { S = migrateV1(S); migrated = true; } catch (e) { S = null; } }
  if (!S || S.v !== VERSION) S = freshState();
  S.settings = Object.assign({}, freshState().settings, S.settings || {}); // fill any missing settings (e.g. partial/old data)
  if (migrated) try { localStorage.setItem(KEY, JSON.stringify(S)); } catch (e) { /* storage full */ }
  // The pre-rename key may still hold v1 seed data: strip it the same way (user-created data is kept there too).
  for (const k of OLD_KEYS) { try { const o = JSON.parse(localStorage.getItem(k)); if (o && o.v === 1) localStorage.setItem(k, JSON.stringify(migrateV1(o))); } catch (e) { /* ignore unreadable */ } }

  /* v1 → v2: the seed catalog (videos, channel playlists, generated comments) no longer exists.
     Anything pointing at a video that is not one of the user's own uploads is seed-derived and dropped;
     accounts, subscriptions, settings, uploads (and their IndexedDB files), user playlists and
     comments on uploads are kept. */
  function migrateV1(old) {
    const up = new Set((old.uploads || []).map((u) => u.id));
    const keepVid = (id) => up.has(id);
    const SEED_PLAYLISTS = new Set(['pl_seed1']);
    const SEED_SEARCHES = new Set(['llama', 'sintel subtitles', 'open movie']);
    const comments = {};
    for (const vid of Object.keys(old.comments || {})) if (keepVid(vid)) comments[vid] = old.comments[vid];
    const keptCommentIds = new Set([].concat(...Object.values(comments)).map((c) => c.id));
    const pick = (obj, ok) => Object.fromEntries(Object.entries(obj || {}).filter(([k]) => ok(k)));
    const notifications = (old.notifications || []).filter((n) => !n.vid || keepVid(n.vid));
    const liveNotif = new Set(notifications.map((n) => n.id));
    const users = {};
    for (const [id, u0] of Object.entries(old.users || {})) {
      const u = Object.assign(newUser(), u0);
      ['liked', 'disliked', 'watchLater', 'hidden', 'shortLikes'].forEach((k) => (u[k] = (u[k] || []).filter(keepVid)));
      u.history = (u.history || []).filter((h) => h && keepVid(h.id));
      u.playlists = (u.playlists || []).filter((pl) => !SEED_PLAYLISTS.has(pl.id)).map((pl) => Object.assign({}, pl, { items: (pl.items || []).filter(keepVid) }));
      u.savedPlaylists = (u.savedPlaylists || []).filter((pid) => !String(pid).startsWith('cp-'));
      u.searches = (u.searches || []).filter((q) => !SEED_SEARCHES.has(q));
      u.commentVotes = pick(u.commentVotes, (cid) => keptCommentIds.has(cid));
      u.notifRead = (u.notifRead || []).filter((nid) => liveNotif.has(nid) || (nid.startsWith('n_up_') && keepVid(nid.slice(5))));
      users[id] = u;
    }
    return Object.assign({}, old, {
      v: VERSION, users, comments, notifications,
      stats: pick(old.stats, keepVid), pins: pick(old.pins, keepVid),
      hearts: pick(old.hearts, (cid) => keptCommentIds.has(cid)),
      deletedComments: (old.deletedComments || []).filter((cid) => keptCommentIds.has(cid)),
      uploads: old.uploads || [],
    });
  }
  let saveT = 0;
  function save(now) {
    clearTimeout(saveT);
    const run = () => { try { localStorage.setItem(KEY, JSON.stringify(S)); } catch (e) { WT.toast && WT.toast('Storage is full — some changes may not persist.'); } };
    if (now) run(); else saveT = setTimeout(run, 120);
  }
  window.addEventListener('beforeunload', () => save(true));

  const me = () => (S.current ? S.accounts.find((a) => a.id === S.current) : null);
  const U = () => (S.current ? (S.users[S.current] = S.users[S.current] || newUser()) : null);

  /* ---------- IndexedDB for uploaded files ---------- */
  const idb = {
    db: null,
    open() {
      if (this.db) return Promise.resolve(this.db);
      return new Promise((res, rej) => {
        if (!window.indexedDB) return rej(new Error('IndexedDB unavailable'));
        const r = indexedDB.open(IDB_NAME, 1);
        r.onupgradeneeded = () => r.result.createObjectStore('files');
        r.onsuccess = () => { this.db = r.result; res(this.db); };
        r.onerror = () => rej(r.error);
      });
    },
    async put(k, v) { const db = await this.open(); return new Promise((res, rej) => { const tx = db.transaction('files', 'readwrite'); tx.objectStore('files').put(v, k); tx.oncomplete = () => res(); tx.onerror = () => rej(tx.error); }); },
    async get(k) { const db = await this.open(); return new Promise((res, rej) => { const q = db.transaction('files').objectStore('files').get(k); q.onsuccess = () => res(q.result); q.onerror = () => rej(q.error); }); },
    async del(k) { const db = await this.open(); return new Promise((res) => { const tx = db.transaction('files', 'readwrite'); tx.objectStore('files').delete(k); tx.oncomplete = () => res(); tx.onerror = () => res(); }); },
  };
  const blobURLs = {};
  async function loadUploads() {
    for (const up of S.uploads) {
      if (blobURLs[up.id]) continue;
      try { const b = await idb.get('video:' + up.id); if (b) blobURLs[up.id] = URL.createObjectURL(b); } catch (e) { /* ignore */ }
    }
  }

  /* ---------- catalog ---------- */
  const seedById = {}; D.videos.forEach((v) => (seedById[v.id] = v));
  const seedCh = {}; D.channels.forEach((c) => (seedCh[c.id] = c));
  function uploadToVideo(up) {
    return Object.assign({}, up, { url: blobURLs[up.id] || '', thumb: up.thumb, thumbV: up.thumb, seed: false, missing: !blobURLs[up.id] });
  }
  function getVideo(id) {
    let v = seedById[id];
    if (!v) { const up = S.uploads.find((u) => u.id === id); if (!up) return null; v = uploadToVideo(up); }
    const st = S.stats[id] || {};
    const pub = v.seed ? BASE - v.ago * DAY : v.published;
    return Object.assign({}, v, { published: pub, views: (v.views || 0) + (st.views || 0), likes: (v.likes || 0) + (st.likes || 0), dislikes: (v.dislikes || 0) + (st.dislikes || 0) });
  }
  function canSee(v) {
    if (!v) return false;
    if (!v.seed && v.visibility === 'private') return v.owner === S.current;
    return true;
  }
  function allVideos(opts = {}) {
    const list = D.videos.map((v) => getVideo(v.id)).concat(S.uploads.map((u) => getVideo(u.id)));
    return list.filter((v) => v.seed || v.visibility === 'public').filter((v) => !(opts.feed && U() && U().hidden.includes(v.id)));
  }
  function getChannel(id) {
    if (!id) return null;
    if (seedCh[id]) {
      const c = seedCh[id];
      return Object.assign({}, c, { subs: c.subs + (S.chSubDelta[id] || 0), seed: true });
    }
    if (id.startsWith('u:')) {
      const acc = S.accounts.find((a) => a.id === id.slice(2)); if (!acc) return null;
      const subDelta = S.chSubDelta[id] || 0;
      return { id, name: acc.name, handle: acc.handle, mono: acc.mono, subs: subDelta, joined: new Date(acc.created).toISOString().slice(0, 10), location: '', verified: false, banner: (hashStr(id) % 8), desc: acc.desc || '', links: [], own: acc.id === S.current, accountId: acc.id };
    }
    return null;
  }
  function allChannels() { return D.channels.map((c) => getChannel(c.id)).concat(S.accounts.filter((a) => S.uploads.some((u) => u.owner === a.id && u.visibility === 'public')).map((a) => getChannel('u:' + a.id))); }
  function channelVideos(chId, all) { if (all && chId === 'u:' + S.current) return S.uploads.filter((u) => u.owner === S.current).map((u) => getVideo(u.id)); return allVideos().filter((v) => v.ch === chId); }
  const isSubbed = (chId) => !!(U() && U().subs.includes(chId));
  function toggleSub(chId) {
    const u = U(); if (!u) return false;
    const i = u.subs.indexOf(chId);
    if (i >= 0) { u.subs.splice(i, 1); S.chSubDelta[chId] = (S.chSubDelta[chId] || 0) - 1; delete u.bells[chId]; }
    else { u.subs.push(chId); S.chSubDelta[chId] = (S.chSubDelta[chId] || 0) + 1; u.bells[chId] = 'personalized'; }
    save(); return i < 0;
  }
  function bump(id, key, n = 1) { S.stats[id] = S.stats[id] || {}; S.stats[id][key] = (S.stats[id][key] || 0) + n; save(); }
  function rate(id, kind) {
    const u = U(); if (!u) return null;
    const L = u.liked, Dl = u.disliked;
    const wasL = L.includes(id), wasD = Dl.includes(id);
    if (wasL) { L.splice(L.indexOf(id), 1); bump(id, 'likes', -1); }
    if (wasD) { Dl.splice(Dl.indexOf(id), 1); bump(id, 'dislikes', -1); }
    if (kind === 'like' && !wasL) { L.unshift(id); bump(id, 'likes', 1); }
    if (kind === 'dislike' && !wasD) { Dl.unshift(id); bump(id, 'dislikes', 1); }
    save(); return L.includes(id) ? 'like' : Dl.includes(id) ? 'dislike' : null;
  }
  function addHistory(id, pos, dur) {
    const u = U(); if (!u || u.historyPaused) return;
    const i = u.history.findIndex((x) => x.id === id);
    const prev = i >= 0 ? u.history.splice(i, 1)[0] : null;
    u.history.unshift({ id, t: Date.now(), pos: pos != null ? pos : prev ? prev.pos : 0, dur: dur || (prev && prev.dur) || 0 });
    if (u.history.length > 300) u.history.length = 300;
    save();
  }
  function setPos(id, pos, dur) { const u = U(); if (!u || u.historyPaused) return; const e = u.history.find((x) => x.id === id); if (e) { e.pos = pos; if (dur) e.dur = dur; save(); } }
  function progressOf(id) { const u = U(); if (!u) return 0; const e = u.history.find((x) => x.id === id); if (!e || !e.dur) return 0; return Math.min(1, e.pos / e.dur); }
  function resumePos(id) { const u = U(); if (!u) return 0; const e = u.history.find((x) => x.id === id); if (!e || !e.dur) return 0; return e.pos > 5 && e.pos < e.dur - 8 ? e.pos : 0; }

  /* ---------- playlists ---------- */
  function getPlaylist(id) {
    const u = U();
    if (id === 'WL') return u ? { id, name: 'Watch later', system: true, owner: me(), items: u.watchLater, vis: 'private', reorder: true } : null;
    if (id === 'LL') return u ? { id, name: 'Liked videos', system: true, owner: me(), items: u.liked.filter((x) => { const v = getVideo(x); return v && !v.short; }), vis: 'private', reorder: false } : null;
    const cp = D.channelPlaylists.find((p) => p.id === id);
    if (cp) { const ch = getChannel(cp.ch); return { id, name: cp.title, desc: cp.desc, channel: ch, items: cp.items.slice(), vis: 'public', readonly: true, reorder: false }; }
    for (const acc of S.accounts) {
      const uu = S.users[acc.id]; if (!uu) continue;
      const p = uu.playlists.find((x) => x.id === id);
      if (p && (acc.id === S.current || p.vis !== 'private')) return Object.assign({}, p, { owner: acc, mine: acc.id === S.current, reorder: acc.id === S.current, readonly: acc.id !== S.current, _ref: p });
    }
    return null;
  }
  function playlistsFor(chId) { return D.channelPlaylists.filter((p) => p.ch === chId).map((p) => getPlaylist(p.id)); }

  /* ---------- comments ---------- */
  function commentsFor(vid) {
    const v = getVideo(vid); if (!v) return [];
    const mine = S.comments[vid] || [];
    const pinId = S.pins[vid];
    return mine.filter((c) => !S.deletedComments.includes(c.id)).map((c) => {
      const vote = U() ? U().commentVotes[c.id] || 0 : 0;
      const pinned = pinId !== undefined ? c.id === pinId : !!c.pinned;
      return Object.assign({}, c, { pinned, vote, likesShown: c.likes + (vote === 1 ? 1 : 0), hearted: c.hearted || !!S.hearts[c.id] });
    });
  }
  function addComment(vid, text, parent) {
    const acc = me(); if (!acc) return null;
    const c = { id: uid('c'), vid, parent: parent || null, author: { name: acc.name, handle: acc.handle, mono: acc.mono, acc: acc.id, ch: 'u:' + acc.id }, text, likes: 0, ts: Date.now() };
    (S.comments[vid] = S.comments[vid] || []).push(c); save(); return c;
  }
  function deleteComment(vid, id) {
    const arr = S.comments[vid] || [];
    const kill = new Set([id]); arr.forEach((c) => { if (c.parent === id) kill.add(c.id); });
    S.comments[vid] = arr.filter((c) => !kill.has(c.id));
    if (id.startsWith('sc_')) S.deletedComments.push(id);
    save();
  }
  function editComment(vid, id, text) { const c = (S.comments[vid] || []).find((x) => x.id === id); if (c) { c.text = text; c.edited = true; save(); } }
  function voteComment(id, val) { const u = U(); if (!u) return; if (u.commentVotes[id] === val) delete u.commentVotes[id]; else u.commentVotes[id] = val; save(); }

  /* ---------- notifications ---------- */
  function notifications() {
    const u = U(); if (!u) return [];
    const list = [];
    for (const chId of u.subs) {
      if (u.bells[chId] === 'none') continue;
      const ch = getChannel(chId); if (!ch) continue;
      channelVideos(chId).filter((v) => BASE - v.published < 45 * DAY).forEach((v) => list.push({ id: 'n_up_' + v.id, ts: v.published, ch, vid: v.id, text: `<b>${WT.u.esc(ch.name)}</b> uploaded: ${WT.u.esc(v.title)}` }));
    }
    S.notifications.filter((n) => n.acc === S.current).forEach((n) => list.push(Object.assign({}, n, { ch: getChannel(n.chId) || { mono: 'TV', name: 'WUNDERLAND TV' } })));
    return list.sort((a, b) => b.ts - a.ts).slice(0, 40).map((n) => Object.assign(n, { unread: !u.notifRead.includes(n.id) }));
  }
  function pushNotif(n) { S.notifications.unshift(Object.assign({ id: uid('n'), ts: Date.now(), acc: S.current }, n)); if (S.notifications.length > 100) S.notifications.length = 100; save(); WT.emit && WT.emit('notif'); }

  WT.store = { get S() { return S; }, save, me, U, newUser, idb, blobURLs, loadUploads, getVideo, allVideos, canSee, getChannel, allChannels, channelVideos, isSubbed, toggleSub, bump, rate, addHistory, setPos, progressOf, resumePos, getPlaylist, playlistsFor, commentsFor, addComment, deleteComment, editComment, voteComment, notifications, pushNotif, BASE,
    reset() { localStorage.removeItem(KEY); S = freshState(); save(true); },
    switchTo(id) { S.current = id; if (id && !S.users[id]) S.users[id] = newUser(); save(true); },
    addAccount(name) { const id = uid('acc'); const mono = name.split(/\s+/).map((w) => w[0]).join('').slice(0, 2).toUpperCase() || 'U'; const handle = '@' + name.toLowerCase().replace(/[^a-z0-9]+/g, '.').replace(/^\.|\.$/g, '') ; S.accounts.push({ id, name, handle, mono, desc: '', created: Date.now() }); S.users[id] = newUser(); S.current = id; save(true); return id; },
    /* Link a WUNDERLAND Account (from music.wunderland.gg) to a local TV profile. TV data stays in this browser, keyed by wl:<id>. */
    linkWunderland(user) {
      const id = 'wl:' + user.id;
      const mono = String(user.displayName || user.username || 'U').split(/\s+/).map((w) => w[0]).join('').slice(0, 2).toUpperCase() || 'U';
      const handle = '@' + user.username;
      let acc = S.accounts.find((a) => a.id === id);
      if (!acc) {
        acc = { id: id, name: user.displayName || user.username, handle: handle, mono: mono, desc: '', created: Date.now(), wunderland: true, username: user.username };
        S.accounts.push(acc);
        S.users[id] = newUser();
      } else {
        acc.name = user.displayName || acc.name;
        acc.handle = handle;
        acc.mono = mono;
        acc.wunderland = true;
        acc.username = user.username;
      }
      save(true);
      return id;
    },
    clearStaleWunderland() {
      if (S.current && String(S.current).indexOf('wl:') === 0) { S.current = null; save(true); }
    },
  };
})(window.WT);
