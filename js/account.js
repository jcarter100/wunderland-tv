/* WUNDERLAND Account client. One account for music.wunderland.gg and tv.wunderland.gg: sign-in lives on the music
   backend (shared cookie on .wunderland.gg); TV content is served by its own API (/api/tv) and its own database. */
(function (WT) {
  const musicHost = () => {
    try { const custom = localStorage.getItem('WL_ACCOUNT_URL'); if (custom) return custom.replace(/\/$/, ''); } catch (e) { /* ignore */ }
    if (location.hostname === 'localhost' || location.hostname === '127.0.0.1') return 'http://localhost:3000';
    return 'https://music.wunderland.gg';
  };
  const SITE = musicHost();
  let csrf = '';
  let user = null;

  async function api(path, opt) {
    opt = opt || {};
    const headers = {};
    if (opt.body) headers['Content-Type'] = 'application/json';
    if (csrf) headers['X-CSRF-Token'] = csrf;
    let r;
    try {
      r = await fetch(SITE + path, { method: opt.method || 'GET', headers, body: opt.body ? JSON.stringify(opt.body) : undefined, credentials: 'include' });
    } catch (e) { throw Object.assign(new Error('Network error — check your connection and try again.'), { status: 0 }); }
    const j = await r.json().catch(() => ({}));
    if (j && j.csrf) csrf = j.csrf;
    if (!r.ok) throw Object.assign(new Error((j && j.error) || 'Something went wrong (' + r.status + ').'), { status: r.status, data: j });
    return j;
  }
  async function ensureCsrf() { if (!csrf) await api('/api/account/sso/csrf'); return csrf; }
  async function refresh() {
    try { const j = await api('/api/account/sso/me'); user = j.user || null; } catch (e) { user = null; }
    return user;
  }
  async function post(path, body) { await ensureCsrf(); return api(path, { method: 'POST', body: body || {} }); }

  WT.account = {
    site: SITE,
    tvApi: SITE + '/api/tv',
    user: () => user,
    csrf: () => csrf,
    ensureCsrf,
    refresh,
    /** Returns { mfa: true, challenge } when two-step verification is on, else the signed-in account. */
    async login(login, password) { const j = await post('/api/account/sso/login', { email: login, password }); if (!j.mfa) user = j.user; return j; },
    async mfa(challenge, code) { const j = await post('/api/account/sso/mfa', { challenge, code }); user = j.user; return j; },
    async signup(f) { const j = await post('/api/account/sso/signup', f); user = j.user; return j; },
    async logout() { await post('/api/account/sso/logout'); user = null; csrf = ''; },
    manageUrl: () => SITE + '/account',
  };
})(window.WT = window.WT || {});
