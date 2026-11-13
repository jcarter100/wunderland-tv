/* WUNDERLAND Account client: talks to music.wunderland.gg (same users table). TV data stays local. */
(function (WT) {
  const musicHost = () => {
    try { const custom = localStorage.getItem('WL_ACCOUNT_URL'); if (custom) return custom.replace(/\/$/, ''); } catch (e) { /* ignore */ }
    if (location.hostname === 'localhost' || location.hostname === '127.0.0.1') return 'http://localhost:3000';
    return 'https://music.wunderland.gg';
  };
  const SITE = musicHost();
  let csrf = '';
  let user = null;
  let ready = false;

  async function api(path, opt) {
    opt = opt || {};
    const headers = {};
    if (opt.body) headers['Content-Type'] = 'application/json';
    if (opt.csrf || csrf) headers['X-CSRF-Token'] = opt.csrf || csrf;
    const r = await fetch(SITE + path, {
      method: opt.method || 'GET',
      headers: headers,
      body: opt.body ? JSON.stringify(opt.body) : undefined,
      credentials: 'include',
    });
    const j = await r.json().catch(() => ({}));
    if (j && j.csrf) csrf = j.csrf;
    return { status: r.status, j: j };
  }

  function applyUser(next) {
    user = next || null;
    if (user && WT.store && WT.store.linkWunderland) {
      const id = WT.store.linkWunderland(user);
      const cur = WT.store.S.current;
      if (!cur || String(cur).indexOf('wl:') === 0) WT.store.switchTo(id);
    } else if (WT.store && WT.store.clearStaleWunderland) {
      WT.store.clearStaleWunderland();
    }
    if (WT.emit) WT.emit('account');
  }

  async function refresh() {
    try {
      const r = await api('/api/account/sso/me');
      if (r.status === 200) applyUser(r.j.user);
      else applyUser(null);
    } catch (e) {
      applyUser(null);
    } finally {
      ready = true;
    }
    return user;
  }

  async function ensureCsrf() {
    if (csrf) return csrf;
    const r = await api('/api/account/sso/csrf');
    csrf = (r.j && r.j.csrf) || '';
    return csrf;
  }

  async function login(fields) {
    await ensureCsrf();
    return api('/api/account/sso/login', { method: 'POST', body: fields, csrf: csrf });
  }
  async function signup(fields) {
    await ensureCsrf();
    return api('/api/account/sso/signup', { method: 'POST', body: fields, csrf: csrf });
  }
  async function mfa(challenge, code) {
    await ensureCsrf();
    return api('/api/account/sso/mfa', { method: 'POST', body: { challenge: challenge, code: code }, csrf: csrf });
  }
  async function logout() {
    await ensureCsrf();
    const r = await api('/api/account/sso/logout', { method: 'POST', csrf: csrf });
    applyUser(null);
    return r;
  }

  function finishAuth(j) {
    if (j && j.user) { applyUser(j.user); return j.user; }
    return refresh();
  }

  WT.account = {
    site: SITE,
    user: () => user,
    ready: () => ready,
    refresh: refresh,
    login: login,
    signup: signup,
    mfa: mfa,
    logout: logout,
    finishAuth: finishAuth,
    musicLoginUrl: () => SITE + '/login?next=' + encodeURIComponent((WT.SITE && WT.SITE.url) || (location.origin + location.pathname + location.hash)),
  };
})(window.WT);
