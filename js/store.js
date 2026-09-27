/* WUNDERLAND TV store: all state lives in localStorage (key wunderlandtv.v1, migrated from wundertube.v1); uploaded video files live in IndexedDB. */
(function (WT) {
  const { uid, rng, hashStr, DAY } = WT.u;
  const KEY = 'wunderlandtv.v1';
  const IDB_NAME = 'wundertube'; // kept from the pre-rename build so uploaded files stay readable
  const OLD_KEYS = ['wundertube.v1']; // pre-rename key: copied forward once, never deleted
  try { if (!localStorage.getItem(KEY)) { for (const k of OLD_KEYS) { const old = localStorage.getItem(k); if (old) { localStorage.setItem(KEY, old); break; } } } } catch (e) { /* storage unavailable */ }
  const D = window.WT_DATA;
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
    users.acc1.watchLater = ['spring', 'charge', 'tacoma'];
    users.acc1.liked = ['cam3', 'bbb'];
    users.acc1.playlists = [{ id: 'pl_seed1', name: 'Sunday screening', desc: 'Long films for a long afternoon.', vis: 'private', items: ['sintel', 'cosmos', 'sprite'], created: BASE - 20 * DAY, updated: BASE - 2 * DAY }];
    users.acc1.history = [
      { id: 'cam3', t: BASE - 3 * 3600e3, pos: 150, dur: 150 },
      { id: 'tos', t: BASE - 26 * 3600e3, pos: 240, dur: 734 },
      { id: 'glass', t: BASE - 3 * DAY, pos: 60, dur: 193 },
    ];
    users.acc1.searches = ['llama', 'sintel subtitles', 'open movie'];
    users.acc2.subs = ['pearl', 'ledger', 'monolith'];
    users.acc3.subs = ['graphite', 'wl-pictures'];
    return { v: 1, accounts, current: 'acc1', users,
      settings: { theme: 'pearl', autoplay: true, captions: false, speed: 1, volume: 0.8, muted: false, sidebarMini: false, reduceMotion: false, hoverPreview: true, grayscale: true, ticker: true },
      stats: {}, comments: {}, deletedComments: [], hearts: {}, pins: {}, uploads: [], notifications: [], chSubDelta: {}, channelEdits: {} };
  }
  let S;
  try { S = JSON.parse(localStorage.getItem(KEY)); } catch (e) { S = null; }
  if (!S || S.v !== 1) S = freshState();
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
  const seedComments = {};
  function genComments(v) {
    if (seedComments[v.id]) return seedComments[v.id];
    const r = rng('c:' + v.id), N = D.commentNames, L = D.commentLines, R = D.commentReplies;
    const ch = getChannel(v.ch); const out = [];
    const pinTs = v.published + (0.02 + r() * 0.05) * (BASE - v.published + DAY);
    out.push({ id: 'sc_' + v.id + '_pin', vid: v.id, parent: null, author: { name: ch.name, handle: ch.handle, mono: ch.mono, ch: ch.id }, text: D.pinnedLines[Math.floor(r() * D.pinnedLines.length)], likes: Math.round(v.likes * 0.004 + 20), ts: pinTs, pinned: true, seed: true });
    const n = 5 + Math.floor(r() * 6);
    const dur = v.duration || 60;
    for (let i = 0; i < n; i++) {
      const name = N[Math.floor(r() * N.length)];
      const t = Math.floor(r() * dur * 0.9);
      const text = L[Math.floor(r() * L.length)].replace('{t}', WT.u.fmtTime(t));
      const ts = v.published + r() * (BASE - v.published);
      const likes = Math.round(Math.pow(r(), 2.2) * v.likes * 0.01);
      const c = { id: 'sc_' + v.id + '_' + i, vid: v.id, parent: null, author: { name: name, handle: '@' + name, mono: name.replace(/[^a-z]/gi, '').slice(0, 2).toUpperCase() }, text, likes, ts, seed: true, hearted: r() < 0.25 };
      out.push(c);
      const nr = r() < 0.45 ? 1 + Math.floor(r() * 3) : 0;
      for (let j = 0; j < nr; j++) {
        const rn = N[Math.floor(r() * N.length)];
        out.push({ id: c.id + '_r' + j, vid: v.id, parent: c.id, author: { name: rn, handle: '@' + rn, mono: rn.replace(/[^a-z]/gi, '').slice(0, 2).toUpperCase() }, text: (r() < 0.4 ? '@' + name + ' ' : '') + R[Math.floor(r() * R.length)], likes: Math.round(r() * 40), ts: ts + r() * (BASE - ts), seed: true });
      }
    }
    seedComments[v.id] = out; return out;
  }
  function commentsFor(vid) {
    const v = getVideo(vid); if (!v) return [];
    const base = v.seed ? genComments(v) : [];
    const mine = S.comments[vid] || [];
    const pinId = S.pins[vid];
    return base.concat(mine).filter((c) => !S.deletedComments.includes(c.id)).map((c) => {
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
  };
})(window.WT);
