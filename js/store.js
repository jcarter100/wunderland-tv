/* WUNDERLAND TV store: a synchronous cache of the server state (GET /api/bootstrap) plus write methods that call the API.
   Reads (getVideo, allVideos, U(), …) are synchronous so views render instantly; writes update the cache optimistically and
   roll back with a toast if the server refuses. Device preferences (theme, volume, autoplay…) stay in localStorage. */
(function (WT) {
  const SETTINGS_KEY = 'wunderlandtv.settings';
  const DEFAULTS = { theme: 'device', autoplay: true, captions: false, speed: 1, volume: 0.8, muted: false, sidebarMini: false, reduceMotion: false, hoverPreview: true, grayscale: true, ticker: true, theater: false, shortsMuted: false };
  function loadSettings() {
    let s = null;
    try { s = JSON.parse(localStorage.getItem(SETTINGS_KEY)); } catch (e) { /* ignore */ }
    if (!s) { // carry device preferences over from the earlier local-only build (its other data stays untouched)
      try { const old = JSON.parse(localStorage.getItem('wunderlandtv.v1') || localStorage.getItem('wundertube.v1')); if (old && old.settings) s = old.settings; } catch (e) { /* ignore */ }
    }
    const out = Object.assign({}, DEFAULTS, s || {});
    if (!Number.isFinite(out.volume)) out.volume = DEFAULTS.volume;
    if (!Number.isFinite(out.speed) || out.speed <= 0) out.speed = 1;
    return out;
  }
  const settings = loadSettings();
  let saveT = 0;
  function save(now) {
    clearTimeout(saveT);
    const run = () => { try { localStorage.setItem(SETTINGS_KEY, JSON.stringify(settings)); } catch (e) { /* storage full or blocked */ } };
    if (now) run(); else saveT = setTimeout(run, 120);
  }
  window.addEventListener('beforeunload', () => save(true));

  /* ---------- cache ---------- */
  const C = { me: null, channels: new Map(), videos: new Map(), playlists: new Map(), mine: null, notifications: [], comments: {}, config: { maxUploadMb: 40, snipMaxSeconds: 90, chunkBytes: 4194304 }, at: 0, sig: '' };
  const S = { settings, get current() { return C.me ? C.me.id : null; } };

  /* ---------- API ---------- */
  /** TV API lives on the shared WUNDERLAND backend (/api/tv/*); paths are written as '/api/…' and rebased here. */
  const apiUrl = (url) => (url.indexOf('/api/') === 0 ? WT.account.tvApi + url.slice(4) : url);
  async function api(method, url, data) {
    if (WT.demo && WT.demo.active) return WT.demo.api(method, url, data);
    const opts = { method, credentials: 'include', headers: {} };
    if (method !== 'GET') { await WT.account.ensureCsrf(); opts.headers['X-CSRF-Token'] = WT.account.csrf(); }
    if (data !== undefined) { opts.headers['Content-Type'] = 'application/json'; opts.body = JSON.stringify(data); }
    let res;
    try { res = await fetch(apiUrl(url), opts); } catch (e) { throw Object.assign(new Error('Network error — check your connection and try again.'), { status: 0 }); }
    let out = null; try { out = await res.json(); } catch (e) { /* not JSON */ }
    if (!res.ok) {
      const e = new Error((out && out.error) || 'Something went wrong (' + res.status + ').'); e.status = res.status; e.data = out;
      if (res.status === 401 && C.me && method !== 'GET') { C.me = null; C.mine = null; WT.emit && WT.emit('account'); }
      throw e;
    }
    return out || {};
  }
  /** Run a write in the background; on failure undo the optimistic change and tell the user. */
  function bg(promise, undo, after) {
    return promise.then((r) => { after && after(r); return r; }).catch((e) => { try { undo && undo(); } catch (x) { /* ignore */ } WT.toast && WT.toast(e.message); WT.emit && WT.emit('data'); return null; });
  }

  function ingest(b) {
    C.me = b.me; C.config = b.config || C.config; C.at = b.at || Date.now();
    C.channels = new Map(b.channels.map((c) => [c.id, c]));
    C.videos = new Map(b.videos.map((v) => [v.id, v]));
    C.playlists = new Map((b.playlists || []).map((p) => [p.id, p]));
    if (b.mine) { (b.mine.savedData || []).forEach((p) => C.playlists.set(p.id, p)); delete b.mine.savedData; }
    C.mine = b.mine; C.notifications = b.notifications || [];
  }
  const signature = (b) => JSON.stringify([b.me && b.me.id, b.me && b.me.name, b.videos.map((v) => [v.id, v.views, v.likes, v.comments, v.title, v.thumb, v.visibility]), b.channels.map((c) => [c.id, c.subs, c.name, c.avatar, c.bannerImg]), (b.notifications || []).map((n) => n.id + n.unread), (b.playlists || []).map((p) => p.id + p.items.length)]);
  async function init() {
    if (WT.demo && WT.demo.shouldStart()) WT.demo.start('flag');
    try {
      const b = await api('GET', '/api/bootstrap'); C.sig = signature(b); ingest(b);
    } catch (e) {
      if (WT.demo && WT.demo.active) throw e;
      if (WT.demo && WT.demo.canFallback()) { WT.demo.start('offline'); const b = await api('GET', '/api/bootstrap'); C.sig = signature(b); ingest(b); return; }
      throw e;
    }
  }
  /** Re-fetch everything; resolves true if anything visible changed. */
  async function refresh() {
    const b = await api('GET', '/api/bootstrap'); const sig = signature(b);
    const changed = sig !== C.sig; C.sig = sig;
    const keepComments = C.comments; ingest(b); C.comments = keepComments;
    return changed;
  }

  /* ---------- identity ---------- */
  const me = () => C.me;
  const U = () => C.mine;
  const isAdmin = () => !!(C.me && C.me.role === 'admin');
  const config = () => C.config;

  /* ---------- catalog ---------- */
  const getVideo = (id) => (id && C.videos.get(id)) || null;
  const canSee = (v) => !!v;
  function allVideos(opts = {}) {
    const hid = opts.feed && C.mine ? new Set(C.mine.hidden) : null;
    return [...C.videos.values()].filter((v) => v.visibility === 'public' && !(hid && hid.has(v.id)));
  }
  function getChannel(id) {
    const c = id && C.channels.get(id); if (!c) return null;
    return Object.assign({}, c, { own: !!(C.me && C.me.ch === id) });
  }
  const allChannels = () => [...C.channels.values()].filter((c) => c.videoCount > 0 || (C.me && C.me.ch === c.id)).map((c) => getChannel(c.id));
  function channelVideos(chId, all) {
    const own = C.me && C.me.ch === chId;
    return [...C.videos.values()].filter((v) => v.ch === chId && (v.visibility === 'public' || (all && own))).sort((a, b) => b.published - a.published);
  }
  function myVideos() { return C.me ? [...C.videos.values()].filter((v) => v.owner === C.me.id).sort((a, b) => b.published - a.published) : []; }
  function addVideo(v) { C.videos.set(v.id, v); }
  async function fetchVideo(id) {
    const r = await api('GET', '/api/videos/' + encodeURIComponent(id));
    C.videos.set(r.video.id, r.video); if (r.channel && !C.channels.has(r.channel.id)) C.channels.set(r.channel.id, r.channel);
    return r.video;
  }
  async function fetchChannel(id) {
    const r = await api('GET', '/api/channels/' + encodeURIComponent(id));
    C.channels.set(r.channel.id, r.channel); r.videos.forEach((v) => C.videos.set(v.id, v)); r.playlists.forEach((p) => { if (!(C.me && p.ownerId === C.me.id)) C.playlists.set(p.id, p); });
    return r.channel;
  }

  /* ---------- subscriptions ---------- */
  const isSubbed = (chId) => !!(C.mine && C.mine.subs.includes(chId));
  function bumpSubs(chId, n) { const c = C.channels.get(chId); if (c) c.subs = Math.max(0, c.subs + n); }
  function toggleSub(chId) {
    const u = C.mine; if (!u) return false;
    const on = !u.subs.includes(chId);
    const apply = (val) => { if (val) { if (!u.subs.includes(chId)) u.subs.push(chId); u.bells[chId] = 'personalized'; bumpSubs(chId, 1); } else { u.subs = u.subs.filter((x) => x !== chId); delete u.bells[chId]; bumpSubs(chId, -1); } };
    apply(on);
    bg(api('POST', '/api/subscriptions', { ch: chId, on }), () => { apply(!on); WT.emit('subs', chId); }, (r) => { if (r.channel) { C.channels.set(r.channel.id, r.channel); WT.emit('subs', chId); } });
    return on;
  }
  function setBell(chId, bell) { const u = C.mine; if (!u) return; const prev = u.bells[chId]; u.bells[chId] = bell; bg(api('POST', '/api/subscriptions', { ch: chId, bell }), () => { u.bells[chId] = prev; }); }

  /* ---------- ratings, views ---------- */
  function rate(id, kind) {
    const u = C.mine; if (!u) return null; const v = C.videos.get(id); if (!v) return null;
    const wasL = u.liked.includes(id), wasD = u.disliked.includes(id);
    const value = kind === 'like' ? (wasL ? 0 : 1) : (wasD ? 0 : -1);
    const snap = { liked: u.liked.slice(), disliked: u.disliked.slice(), likes: v.likes, dislikes: v.dislikes };
    u.liked = u.liked.filter((x) => x !== id); u.disliked = u.disliked.filter((x) => x !== id);
    if (wasL) v.likes--; if (wasD) v.dislikes--;
    if (value === 1) { u.liked.unshift(id); v.likes++; } if (value === -1) { u.disliked.unshift(id); v.dislikes++; }
    bg(api('POST', `/api/videos/${id}/rate`, { value }), () => { Object.assign(u, { liked: snap.liked, disliked: snap.disliked }); Object.assign(v, { likes: snap.likes, dislikes: snap.dislikes }); }, (r) => { v.likes = r.likes; v.dislikes = r.dislikes; });
    return value === 1 ? 'like' : value === -1 ? 'dislike' : null;
  }
  const viewed = new Set();
  function view(id) {
    if (viewed.has(id)) return; viewed.add(id);
    api('POST', `/api/videos/${id}/view`).then((r) => { const v = C.videos.get(id); if (v && r.views != null && v.views !== r.views) { v.views = r.views; WT.emit('viewcount', id); } }).catch(() => viewed.delete(id));
  }

  /* ---------- history ---------- */
  function addHistory(id, pos, dur) {
    const u = C.mine; if (!u || u.historyPaused) return;
    const i = u.history.findIndex((x) => x.id === id); const prev = i >= 0 ? u.history.splice(i, 1)[0] : null;
    const e = { id, t: Date.now(), pos: pos != null ? pos : prev ? prev.pos : 0, dur: dur || (prev && prev.dur) || 0 };
    u.history.unshift(e); if (u.history.length > 300) u.history.length = 300;
    api('POST', '/api/history', { id, pos: e.pos, dur: e.dur }).catch(() => {});
  }
  const posT = {};
  function setPos(id, pos, dur) {
    const u = C.mine; if (!u || u.historyPaused) return; const e = u.history.find((x) => x.id === id); if (!e) return;
    e.pos = Number.isFinite(pos) ? pos : 0; if (Number.isFinite(dur) && dur) e.dur = dur;
    clearTimeout(posT[id]); posT[id] = setTimeout(() => api('POST', '/api/history', { id, pos: e.pos, dur: e.dur, touch: false }).catch(() => {}), 1500);
  }
  function progressOf(id) { const u = C.mine; if (!u) return 0; const e = u.history.find((x) => x.id === id); if (!e || !e.dur) return 0; return Math.min(1, e.pos / e.dur); }
  function resumePos(id) { const u = C.mine; if (!u) return 0; const e = u.history.find((x) => x.id === id); if (!e || !e.dur) return 0; return e.pos > 5 && e.pos < e.dur - 8 ? e.pos : 0; }
  function removeHistory(id) { const u = C.mine; const i = u.history.findIndex((x) => x.id === id); if (i < 0) return null; const e = u.history.splice(i, 1)[0]; bg(api('DELETE', '/api/history?id=' + encodeURIComponent(id)), () => u.history.splice(i, 0, e)); return { i, e }; }
  function restoreHistory(r) { const u = C.mine; if (!r) return; u.history.splice(r.i, 0, r.e); api('POST', '/api/history', { id: r.e.id, pos: r.e.pos, dur: r.e.dur, t: r.e.t }).catch(() => {}); }
  function clearHistory() { const u = C.mine; const old = u.history; u.history = []; bg(api('DELETE', '/api/history'), () => { u.history = old; }); }
  function setHistoryPaused(on) { const u = C.mine; u.historyPaused = on; bg(api('PATCH', '/api/me/prefs', { historyPaused: on }), () => { u.historyPaused = !on; }); }
  function addSearch(t) { const u = C.mine; if (!u || u.historyPaused) return; u.searches = [t].concat(u.searches.filter((s) => s !== t)).slice(0, 20); api('PATCH', '/api/me/prefs', { searches: u.searches }).catch(() => {}); }
  function removeSearch(t) { const u = C.mine; if (!u) return; u.searches = u.searches.filter((s) => s !== t); api('PATCH', '/api/me/prefs', { searches: u.searches }).catch(() => {}); }
  function clearSearches() { const u = C.mine; if (!u) return; u.searches = []; api('PATCH', '/api/me/prefs', { searches: [] }).catch(() => {}); }

  /* ---------- watch later, hidden ---------- */
  function setWL(id, on, index) {
    const u = C.mine; if (!u) return; const old = u.watchLater.slice();
    u.watchLater = u.watchLater.filter((x) => x !== id); if (on) { if (index != null) u.watchLater.splice(index, 0, id); else u.watchLater.push(id); }
    const order = u.watchLater.slice();
    const p = on ? api('POST', '/api/lists', { list: 'wl', id, on: true }).then(() => (index != null ? api('PUT', '/api/lists', { list: 'wl', order }) : null)) : api('POST', '/api/lists', { list: 'wl', id, on: false });
    bg(p, () => { u.watchLater = old; });
  }
  function reorderWL(order) { const u = C.mine; const old = u.watchLater; u.watchLater = order.slice(); bg(api('PUT', '/api/lists', { list: 'wl', order }), () => { u.watchLater = old; }); }
  function setHidden(id, on) { const u = C.mine; if (!u) return; const old = u.hidden.slice(); u.hidden = u.hidden.filter((x) => x !== id); if (on) u.hidden.push(id); bg(api('POST', '/api/lists', { list: 'hidden', id, on }), () => { u.hidden = old; }); }
  function unhideAll() { const u = C.mine; const old = u.hidden; u.hidden = []; bg(api('DELETE', '/api/lists', { list: 'hidden' }), () => { u.hidden = old; }); }

  /* ---------- playlists ---------- */
  function myPl(id) { return C.mine ? C.mine.playlists.find((p) => p.id === id) : null; }
  function getPlaylist(id) {
    const u = C.mine; const acc = C.me;
    if (id === 'WL') return u ? { id, name: 'Watch later', system: true, owner: acc, items: u.watchLater.filter((x) => C.videos.has(x)), vis: 'private', reorder: true, mine: true } : null;
    if (id === 'LL') return u ? { id, name: 'Liked videos', system: true, owner: acc, items: u.liked.filter((x) => { const v = getVideo(x); return v && !v.short; }), vis: 'private', reorder: false, mine: true } : null;
    const p = myPl(id);
    if (p) return Object.assign({}, p, { items: p.items.filter((x) => C.videos.has(x)), owner: acc, channel: getChannel(acc.ch), mine: true, reorder: true, readonly: false, _ref: p });
    const q = C.playlists.get(id);
    if (q) { const ch = getChannel(q.ch); return Object.assign({}, q, { items: q.items.filter((x) => C.videos.has(x)), channel: ch, owner: ch, readonly: true, reorder: false }); }
    return null;
  }
  function playlistsFor(chId) {
    if (C.me && C.me.ch === chId) return C.mine.playlists.filter((p) => p.vis === 'public').map((p) => getPlaylist(p.id));
    return [...C.playlists.values()].filter((p) => p.ch === chId && p.vis === 'public').map((p) => getPlaylist(p.id));
  }
  function searchablePlaylists() {
    const out = [...C.playlists.values()].filter((p) => p.vis === 'public' && !(C.me && p.ownerId === C.me.id)).map((p) => getPlaylist(p.id));
    if (C.mine) C.mine.playlists.forEach((p) => out.push(getPlaylist(p.id)));
    return out.filter(Boolean);
  }
  async function fetchPlaylist(id) {
    const r = await api('GET', '/api/playlists/' + encodeURIComponent(id));
    r.videos.forEach((v) => C.videos.set(v.id, v)); if (r.channel && !C.channels.has(r.channel.id)) C.channels.set(r.channel.id, r.channel);
    if (!myPl(id)) C.playlists.set(id, r.playlist);
    return r.playlist;
  }
  async function createPlaylist(o) {
    const r = await api('POST', '/api/playlists', { name: o.name, vis: o.vis, desc: o.desc || '', items: o.items || [] });
    C.mine.playlists.unshift(r.playlist); WT.emit('lists'); return r.playlist;
  }
  function setPlaylistItem(id, vid, on, index) {
    const p = myPl(id); if (!p) return; const old = p.items.slice();
    p.items = p.items.filter((x) => x !== vid); if (on) { if (index != null) p.items.splice(index, 0, vid); else p.items.push(vid); } p.updated = Date.now();
    bg(api('POST', `/api/playlists/${id}/items`, { video: vid, on, index }), () => { p.items = old; }, (r) => { if (r.playlist) Object.assign(p, r.playlist); });
  }
  function reorderPlaylist(id, items) {
    if (id === 'WL') return reorderWL(items);
    const p = myPl(id); if (!p) return; const old = p.items; p.items = items.slice(); p.updated = Date.now();
    bg(api('PATCH', '/api/playlists/' + id, { items }), () => { p.items = old; });
  }
  async function updatePlaylist(id, f) { const r = await api('PATCH', '/api/playlists/' + id, f); const p = myPl(id); if (p) Object.assign(p, r.playlist); WT.emit('lists'); return r.playlist; }
  async function deletePlaylist(id) { await api('DELETE', '/api/playlists/' + id); C.mine.playlists = C.mine.playlists.filter((p) => p.id !== id); WT.emit('lists'); }
  function savePlaylist(id, on) { const u = C.mine; const old = u.savedPlaylists.slice(); u.savedPlaylists = u.savedPlaylists.filter((x) => x !== id); if (on) u.savedPlaylists.push(id); bg(api('POST', `/api/playlists/${id}/save`, { on }), () => { u.savedPlaylists = old; }); }

  /* ---------- comments ---------- */
  const commentsFor = (vid) => C.comments[vid] || [];
  const setComments = (vid, list) => { C.comments[vid] = list; const v = C.videos.get(vid); if (v) v.comments = list.length; return list; };
  async function loadComments(vid) { const r = await api('GET', `/api/videos/${vid}/comments`); return setComments(vid, r.comments); }
  async function addComment(vid, text, parent) { const r = await api('POST', `/api/videos/${vid}/comments`, { text, parent: parent || null }); return setComments(vid, r.comments); }
  async function editComment(vid, id, text) { const r = await api('PATCH', '/api/comments/' + id, { text }); return setComments(vid, r.comments); }
  async function deleteComment(vid, id) { const r = await api('DELETE', '/api/comments/' + id); return setComments(vid, r.comments); }
  async function voteComment(vid, id, val) { const c = commentsFor(vid).find((x) => x.id === id); const value = c && c.vote === val ? 0 : val; const r = await api('POST', `/api/comments/${id}/vote`, { value }); return setComments(vid, r.comments); }
  async function pinComment(vid, id, on) { const r = await api('POST', `/api/comments/${id}/pin`, { on }); return setComments(vid, r.comments); }
  async function heartComment(vid, id, on) { const r = await api('POST', `/api/comments/${id}/heart`, { on }); return setComments(vid, r.comments); }

  /* ---------- notifications ---------- */
  function notifications() {
    if (!C.me) return [];
    return C.notifications.map((n) => Object.assign({}, n, { ch: getChannel(n.chId) || { id: '', mono: 'TV', name: 'WUNDERLAND TV' } }));
  }
  function markRead(ids) {
    const set = ids === 'all' ? null : new Set(ids);
    C.notifications.forEach((n) => { if (!set || set.has(n.id)) n.unread = false; });
    api('POST', '/api/notifications', set ? { ids: [...set] } : { all: true }).catch(() => {});
  }
  async function pollNotifications() {
    if (!C.me) return false;
    const r = await api('GET', '/api/notifications');
    const before = C.notifications.map((n) => n.id + n.unread).join();
    C.notifications = r.notifications;
    return before !== C.notifications.map((n) => n.id + n.unread).join();
  }

  /* ---------- uploads (chunked, resumable, streamed to disk on the server) ---------- */
  async function createUpload(meta) { return api('POST', '/api/videos', meta); }
  async function putChunk(id, blob, offset, onProgress) {
    await WT.account.ensureCsrf();
    return new Promise((resolve, reject) => {
      const x = new XMLHttpRequest();
      x.open('PUT', apiUrl(`/api/videos/${id}/chunk?offset=${offset}`));
      x.withCredentials = true;
      x.setRequestHeader('Content-Type', 'application/octet-stream');
      x.setRequestHeader('X-CSRF-Token', WT.account.csrf());
      x.upload.onprogress = (e) => onProgress && onProgress(e.loaded);
      x.onload = () => { let out = null; try { out = JSON.parse(x.responseText); } catch (e) { /* ignore */ } if (x.status >= 200 && x.status < 300) resolve(out); else reject(Object.assign(new Error((out && out.error) || 'Upload failed (' + x.status + ')'), { status: x.status, data: out })); };
      x.onerror = () => reject(Object.assign(new Error('Network error during upload'), { status: 0 }));
      x.send(blob);
    });
  }
  async function uploadFile(id, file, chunkBytes, onProgress, cancelled) {
    let offset = 0, tries = 0;
    while (offset < file.size) {
      if (cancelled && cancelled()) throw Object.assign(new Error('Upload cancelled'), { cancelled: true });
      const end = Math.min(file.size, offset + chunkBytes);
      try {
        const r = await putChunk(id, file.slice(offset, end), offset, (n) => onProgress && onProgress(offset + n, file.size));
        offset = r.bytes; tries = 0;
      } catch (e) {
        const serverAt = e.data && typeof e.data.bytes === 'number' ? e.data.bytes : null;
        if (e.status === 409 && serverAt !== null && tries < 5) { tries++; offset = serverAt; continue; } // resume where the server is
        if ((e.status === 0 || e.status === 400 || e.status === 502 || e.status === 503 || e.status === 504) && tries < 5) { tries++; await new Promise((r) => setTimeout(r, 800 * tries)); if (serverAt !== null) offset = serverAt; continue; }
        throw e;
      }
      onProgress && onProgress(offset, file.size);
    }
    const r = await api('POST', `/api/videos/${id}/complete`);
    C.videos.set(r.video.id, r.video);
    const c = C.channels.get(r.video.ch); if (c && r.video.visibility === 'public') c.videoCount++;
    return r.video;
  }
  async function updateVideo(id, f) { const r = await api('PATCH', '/api/videos/' + id, f); C.videos.set(id, r.video); return r.video; }
  async function deleteVideo(id) {
    await api('DELETE', '/api/videos/' + id);
    C.videos.delete(id);
    const u = C.mine; if (u) { ['liked', 'disliked', 'watchLater', 'hidden'].forEach((k) => (u[k] = u[k].filter((x) => x !== id))); u.history = u.history.filter((x) => x.id !== id); u.playlists.forEach((p) => (p.items = p.items.filter((x) => x !== id))); }
    C.playlists.forEach((p) => (p.items = p.items.filter((x) => x !== id)));
  }

  /* ---------- account ---------- */
  /* Sign-in is the shared WUNDERLAND Account (music.wunderland.gg). Your TV channel is created on first use. */
  async function signIn(login, password) { const j = await WT.account.login(login, password); if (!j.mfa) await refresh(); return j; }
  async function finishMfa(challenge, code) { await WT.account.mfa(challenge, code); await refresh(); }
  async function signUp(o) { await WT.account.signup(o); await refresh(); }
  async function signOut() { await WT.account.logout(); await refresh(); }
  /** Deletes your TV channel and its videos; the WUNDERLAND Account itself is managed on music.wunderland.gg. */
  async function deleteAccount() { await api('DELETE', '/api/me', { confirm: 'DELETE' }); await refresh(); }
  async function analytics() { return api('GET', '/api/studio/analytics'); }
  async function reports() { return api('GET', '/api/reports'); }
  async function resolveReport(id, action) { return api('POST', '/api/reports', { id, action }); }
  async function updateChannel(f) { const r = await api('PATCH', '/api/me', f); await refresh(); return r.channel; }
  async function adminDeleteChannel(chId) { await api('DELETE', '/api/channels/' + encodeURIComponent(chId)); await refresh(); }
  async function report(vid, reason) { return api('POST', `/api/videos/${vid}/report`, { reason: reason || '' }); }

  WT.store = { get S() { return S; }, save, api, init, refresh, me, U, isAdmin, config, getVideo, allVideos, canSee, getChannel, allChannels, channelVideos, myVideos, addVideo, fetchVideo, fetchChannel,
    isSubbed, toggleSub, setBell, rate, view, addHistory, setPos, progressOf, resumePos, removeHistory, restoreHistory, clearHistory, setHistoryPaused, addSearch, removeSearch, clearSearches,
    setWL, reorderWL, setHidden, unhideAll, getPlaylist, playlistsFor, searchablePlaylists, fetchPlaylist, createPlaylist, setPlaylistItem, reorderPlaylist, updatePlaylist, deletePlaylist, savePlaylist,
    commentsFor, loadComments, addComment, editComment, deleteComment, voteComment, pinComment, heartComment, notifications, markRead, pollNotifications,
    createUpload, uploadFile, updateVideo, deleteVideo, signIn, finishMfa, signUp, analytics, reports, resolveReport, apiUrl, signOut, deleteAccount, updateChannel, adminDeleteChannel, report,
    get lastRefresh() { return C.at; } };
})(window.WT);
