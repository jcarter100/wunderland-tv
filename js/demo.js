/* Local demo catalog. Used when ?demo=1, WT_DEMO=1, or the TV API is unreachable on localhost.
   Nothing here is sent to production. Every title plays /assets/demo/reel.mp4. */
(function (WT) {
  let active = false;
  let state = null;
  let reason = '';

  function logic() { return WT.logic; }
  function shouldStart() {
    try {
      if (new URLSearchParams(location.search).get('demo') === '1') return true;
      if (localStorage.getItem('WT_DEMO') === '1') return true;
    } catch (e) { /* ignore */ }
    return false;
  }
  function canFallback() {
    const h = location.hostname;
    return h === 'localhost' || h === '127.0.0.1' || h === '';
  }
  function persist() {
    try { sessionStorage.setItem('wt.demo.session', JSON.stringify(state)); } catch (e) { /* ignore */ }
  }
  function start(why) {
    active = true;
    reason = why || 'flag';
    let restored = null;
    try { restored = JSON.parse(sessionStorage.getItem('wt.demo.session') || 'null'); } catch (e) { restored = null; }
    if (restored && restored.v === 1 && restored.videos) state = restored;
    else state = logic().createDemoState(Date.now());
    patchAccount();
    persist();
  }
  function fail(msg, status) {
    const e = new Error(msg);
    e.status = status || 400;
    throw e;
  }
  function ch(id) { return state.channels.find((c) => c.id === id) || null; }
  function video(id) { return state.videos.find((v) => v.id === id) || null; }
  function minePl(id) { return state.mine && state.mine.playlists.find((p) => p.id === id); }
  function visible(v) {
    if (!v) return false;
    if (v.visibility === 'public') return true;
    return !!(state.me && v.owner === state.me.id);
  }
  function bootstrap() {
    return {
      me: state.signedIn ? state.me : null,
      channels: state.channels,
      videos: state.videos.filter(visible),
      playlists: state.playlists.filter((p) => p.vis === 'public'),
      mine: state.signedIn ? state.mine : null,
      notifications: state.signedIn ? state.notifications : [],
      config: state.config,
      at: Date.now(),
    };
  }
  function requireMe() { if (!state.signedIn || !state.me) fail('Sign in with your WUNDERLAND Account.', 401); }
  function commentsOf(vid) { return state.comments[vid] || []; }
  function touchComments(vid, list) { state.comments[vid] = list; const v = video(vid); if (v) v.comments = list.length; return list; }

  function handle(method, url, data) {
    const u = url.split('?')[0];
    data = data || {};
    if (method === 'GET' && u === '/api/bootstrap') return bootstrap();
    if (method === 'GET' && u === '/api/studio/analytics') {
      requireMe();
      const mine = state.videos.filter((v) => v.owner === state.me.id && v.visibility !== 'uploading');
      const totals = mine.reduce((a, v) => ({ videos: a.videos + 1, snips: a.snips + (v.short ? 1 : 0), views: a.views + v.views, likes: a.likes + v.likes, dislikes: a.dislikes + v.dislikes, comments: a.comments + (v.comments || 0) }), { videos: 0, snips: 0, views: 0, likes: 0, dislikes: 0, comments: 0 });
      const chAda = ch(state.me.ch);
      return {
        since: logic().dayKey(Date.now() - 27 * logic().DAY),
        days: state.days,
        totals, subs: chAda ? chAda.subs : 0,
        top: mine.slice().sort((a, b) => b.views - a.views).slice(0, 10).map((v) => ({ id: v.id, title: v.title, short: !!v.short, views: v.views, likes: v.likes })),
        remixes: 0,
        storage: { mineMb: 12, userQuotaMb: 60, usedMb: 40, quotaMb: 150 },
        watch: state.watch, sources: state.sources, tips: state.tips, unlocks: state.unlocks, sparks: state.sparks, preview: state.preview,
      };
    }
    let m;
    if ((m = u.match(/^\/api\/videos\/([^/]+)$/)) && method === 'GET') {
      const v = video(decodeURIComponent(m[1]));
      if (!v || !visible(v)) fail('Video unavailable.', 404);
      return { video: v, channel: ch(v.ch) };
    }
    if ((m = u.match(/^\/api\/channels\/([^/]+)$/)) && method === 'GET') {
      const c = ch(decodeURIComponent(m[1]));
      if (!c) fail('Channel not found.', 404);
      const videos = state.videos.filter((v) => v.ch === c.id && visible(v));
      const playlists = state.playlists.filter((p) => p.ch === c.id);
      if (state.me && state.me.ch === c.id) state.mine.playlists.forEach((p) => { if (p.vis === 'public') playlists.push(Object.assign({ ch: c.id, ownerId: state.me.id }, p)); });
      return { channel: c, videos, playlists };
    }
    if ((m = u.match(/^\/api\/playlists\/([^/]+)$/)) && method === 'GET') {
      const id = decodeURIComponent(m[1]);
      const p = minePl(id) || state.playlists.find((x) => x.id === id);
      if (!p) fail('Playlist unavailable.', 404);
      const items = p.items || [];
      return { playlist: p, channel: ch(p.ch || (state.me && state.me.ch)), videos: items.map(video).filter(Boolean) };
    }
    /* Optimistic writes already mutated the shared cache. Echo it back instead of applying twice. */
    if (method === 'POST' && u === '/api/subscriptions') {
      requireMe();
      const c = ch(data.ch); if (!c) fail('Channel not found.', 404);
      return { channel: c };
    }
    if ((m = u.match(/^\/api\/videos\/([^/]+)\/rate$/)) && method === 'POST') {
      requireMe();
      const v = video(decodeURIComponent(m[1])); if (!v) fail('Video unavailable.', 404);
      return { likes: v.likes, dislikes: v.dislikes };
    }
    if ((m = u.match(/^\/api\/videos\/([^/]+)\/view$/)) && method === 'POST') {
      const v = video(decodeURIComponent(m[1])); if (!v) fail('Video unavailable.', 404);
      v.views++;
      const day = logic().dayKey(Date.now());
      const row = state.days.find((d) => d.day === day);
      if (row) row.views++; else state.days.push({ day, views: 1 });
      return { views: v.views };
    }
    if (u === '/api/history' && (method === 'POST' || method === 'DELETE')) { requireMe(); return { ok: true }; }
    if (u === '/api/me/prefs' && method === 'PATCH') { requireMe(); return { ok: true }; }
    if (u === '/api/lists' && (method === 'POST' || method === 'PUT' || method === 'DELETE')) { requireMe(); return { ok: true }; }
    if (u === '/api/playlists' && method === 'POST') {
      requireMe();
      const p = { id: 'pl_' + Math.random().toString(36).slice(2, 8), name: data.name || 'Playlist', vis: data.vis || 'private', desc: data.desc || '', items: data.items || [], updated: Date.now() };
      return { playlist: p };
    }
    if ((m = u.match(/^\/api\/playlists\/([^/]+)\/items$/)) && method === 'POST') {
      requireMe();
      const p = minePl(decodeURIComponent(m[1])); if (!p) fail('Playlist not found.', 404);
      return { playlist: p };
    }
    if ((m = u.match(/^\/api\/playlists\/([^/]+)$/)) && method === 'PATCH') {
      requireMe();
      const p = minePl(decodeURIComponent(m[1])); if (!p) fail('Playlist not found.', 404);
      if (data.name != null) p.name = data.name;
      if (data.desc != null) p.desc = data.desc;
      if (data.vis != null) p.vis = data.vis;
      if (Array.isArray(data.items)) p.items = data.items.slice();
      p.updated = Date.now();
      return { playlist: p };
    }
    if ((m = u.match(/^\/api\/playlists\/([^/]+)$/)) && method === 'DELETE') {
      requireMe();
      const id = decodeURIComponent(m[1]);
      state.mine.playlists = state.mine.playlists.filter((p) => p.id !== id);
      return { ok: true };
    }
    if ((m = u.match(/^\/api\/playlists\/([^/]+)\/save$/)) && method === 'POST') {
      requireMe();
      const id = decodeURIComponent(m[1]);
      state.mine.savedPlaylists = state.mine.savedPlaylists.filter((x) => x !== id);
      if (data.on) state.mine.savedPlaylists.push(id);
      return { ok: true };
    }
    if ((m = u.match(/^\/api\/videos\/([^/]+)\/comments$/)) && method === 'GET') return { comments: commentsOf(decodeURIComponent(m[1])) };
    if ((m = u.match(/^\/api\/videos\/([^/]+)\/comments$/)) && method === 'POST') {
      requireMe();
      const vid = decodeURIComponent(m[1]);
      const list = commentsOf(vid).slice();
      list.push({ id: 'c_' + Date.now().toString(36), parent: data.parent || null, text: data.text, ts: Date.now(), likes: 0, likesShown: 0, vote: 0, pinned: false, hearted: false, edited: false, author: { id: state.me.id, handle: state.me.handle, ch: state.me.ch, mono: state.me.mono } });
      return { comments: touchComments(vid, list) };
    }
    if ((m = u.match(/^\/api\/comments\/([^/]+)$/)) && method === 'PATCH') {
      requireMe();
      const id = decodeURIComponent(m[1]);
      let found = null;
      Object.keys(state.comments).forEach((vid) => {
        const c = (state.comments[vid] || []).find((x) => x.id === id);
        if (c) { c.text = data.text; c.edited = true; found = vid; }
      });
      if (!found) fail('Comment not found.', 404);
      return { comments: state.comments[found] };
    }
    if ((m = u.match(/^\/api\/comments\/([^/]+)$/)) && method === 'DELETE') {
      requireMe();
      const id = decodeURIComponent(m[1]);
      let found = null;
      Object.keys(state.comments).forEach((vid) => {
        if ((state.comments[vid] || []).some((x) => x.id === id)) {
          state.comments[vid] = state.comments[vid].filter((x) => x.id !== id && x.parent !== id);
          touchComments(vid, state.comments[vid]);
          found = vid;
        }
      });
      if (!found) fail('Comment not found.', 404);
      return { comments: state.comments[found] };
    }
    if ((m = u.match(/^\/api\/comments\/([^/]+)\/(vote|pin|heart)$/))) {
      requireMe();
      const id = decodeURIComponent(m[1]); const act = m[2];
      let found = null;
      Object.keys(state.comments).forEach((vid) => {
        const c = (state.comments[vid] || []).find((x) => x.id === id);
        if (!c) return;
        found = vid;
        if (act === 'vote') { c.vote = c.vote === data.value ? 0 : data.value; c.likesShown = Math.max(0, c.likes + (c.vote === 1 ? 1 : 0)); }
        if (act === 'pin') c.pinned = !!data.on;
        if (act === 'heart') c.hearted = !!data.on;
      });
      if (!found) fail('Comment not found.', 404);
      return { comments: state.comments[found] };
    }
    if (u === '/api/notifications' && method === 'GET') return { notifications: state.signedIn ? state.notifications : [] };
    if (u === '/api/notifications' && method === 'POST') {
      state.notifications.forEach((n) => { if (data.all || (data.ids || []).includes(n.id)) n.unread = false; });
      return { ok: true };
    }
    if (u === '/api/videos' && method === 'POST') fail('Uploads need the WUNDERLAND TV server. Demo mode plays the sample catalog.', 400);
    if ((m = u.match(/^\/api\/videos\/([^/]+)$/)) && method === 'PATCH') {
      requireMe();
      const v = video(decodeURIComponent(m[1])); if (!v || v.owner !== state.me.id) fail('Video not found.', 404);
      ['title', 'desc', 'visibility', 'cat', 'short', 'thumb'].forEach((k) => { if (data[k] != null) v[k] = data[k]; });
      if (data.tags != null) v.tags = String(data.tags).split(',').map((s) => s.trim()).filter(Boolean);
      return { video: v };
    }
    if ((m = u.match(/^\/api\/videos\/([^/]+)$/)) && method === 'DELETE') {
      requireMe();
      const id = decodeURIComponent(m[1]);
      state.videos = state.videos.filter((v) => v.id !== id);
      return { ok: true };
    }
    if ((m = u.match(/^\/api\/videos\/([^/]+)\/report$/)) && method === 'POST') return { ok: true };
    if (u === '/api/reports' && method === 'GET') return { reports: [] };
    if (u === '/api/me' && method === 'PATCH') {
      requireMe();
      if (data.name) { state.me.name = data.name; const c = ch(state.me.ch); if (c) c.name = data.name; }
      if (data.handle) state.me.handle = data.handle;
      if (data.about != null || data.desc != null) { const c = ch(state.me.ch); if (c) c.desc = data.about || data.desc; }
      return { channel: ch(state.me.ch) };
    }
    if (u === '/api/me' && method === 'DELETE') {
      requireMe();
      state.videos = state.videos.filter((v) => v.owner !== state.me.id);
      state.signedIn = false;
      return { ok: true };
    }
    fail('Demo has no ' + method + ' ' + u, 404);
  }

  function patchAccount() {
    const acc = WT.account;
    if (!acc || acc._demo) return;
    acc._demo = true;
    const prev = { login: acc.login, logout: acc.logout, signup: acc.signup, mfa: acc.mfa, refresh: acc.refresh };
    acc.login = async (login) => {
      if (!active) return prev.login(login);
      if (!login) throw new Error('Enter your email or username.');
      state.signedIn = true;
      state.me = state.savedMe;
      state.mine = state.mine || JSON.parse(JSON.stringify(state.savedMine));
      persist();
      return { user: { id: state.me.id, name: state.me.name } };
    };
    acc.logout = async () => {
      if (!active) return prev.logout();
      state.signedIn = false;
      persist();
    };
    acc.signup = async () => { if (!active) return prev.signup(); return acc.login('ada'); };
    acc.mfa = async () => { if (!active) return prev.mfa(); return { user: state.me }; };
    acc.refresh = async () => prev.refresh();
  }

  async function api(method, url, data) {
    const out = handle(method, url, data);
    persist();
    setTimeout(persist, 0);
    return out;
  }

  WT.demo = {
    get active() { return active; },
    get reason() { return reason; },
    get state() { return state; },
    shouldStart, canFallback, start, api,
    setPreview(on) { state.preview = !!on; persist(); },
    setAccess(id, patch) {
      const v = video(id); if (!v) return null;
      Object.assign(v, patch);
      persist();
      return v;
    },
  };
})(window.WT = window.WT || {});
