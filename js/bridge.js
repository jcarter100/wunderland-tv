/* WUNDERLAND MUSIC bridge for TV 3.1.
   Talks to GET/POST /api/tv/bridge on the account origin (already CORS-enabled for TV).
   Any miss, timeout, or non-OK response leaves the local preview in place. */
(function (WT) {
  const state = { status: 'unknown', info: null, error: '', balance: null };

  function connected() { return state.status === 'connected' && !!(state.info && state.info.connected); }
  function paymentsLive() { return connected() && !!state.info.paymentsLive; }
  function balance() { return connected() ? state.balance : null; }
  function pushKey() { return connected() && state.info.push ? state.info.push.publicKey : ''; }

  function applyInfo(body) {
    const info = WT.logic.interpretBridge(body);
    state.info = info;
    state.status = info.connected ? 'connected' : 'offline';
    state.balance = info.balance;
    state.error = '';
    return state;
  }

  async function probe() {
    if (WT.demo && WT.demo.active) { state.status = 'offline'; state.error = 'demo'; return state; }
    if (!WT.account || !WT.account.tvApi) { state.status = 'offline'; state.error = 'no-api'; return state; }
    const ctrl = new AbortController();
    const timer = setTimeout(() => ctrl.abort(), 2500);
    try {
      const r = await fetch(WT.account.tvApi + '/bridge', { credentials: 'include', signal: ctrl.signal });
      if (!r.ok) { state.status = 'offline'; state.error = String(r.status); state.info = null; return state; }
      return applyInfo(await r.json());
    } catch (e) {
      state.status = 'offline';
      state.info = null;
      state.error = e && e.name === 'AbortError' ? 'timeout' : 'unreachable';
      return state;
    } finally { clearTimeout(timer); }
  }

  async function send(method, path, data) {
    if (!connected()) throw Object.assign(new Error('WUNDERLAND MUSIC is not connected.'), { status: 0 });
    let r;
    try {
      const headers = {};
      if (method !== 'GET') {
        await WT.account.ensureCsrf();
        const token = WT.account.csrf();
        if (!token) throw Object.assign(new Error('Missing CSRF token from /api/account/sso/csrf.'), { status: 0 });
        headers['X-CSRF-Token'] = token;
      }
      if (data !== undefined) headers['Content-Type'] = 'application/json';
      r = await fetch(WT.account.tvApi + path, { method, credentials: 'include', headers, body: data !== undefined ? JSON.stringify(data) : undefined });
    } catch (e) {
      if (e && e.status === 0 && /CSRF/.test(e.message || '')) throw e;
      state.status = 'offline';
      throw Object.assign(new Error('WUNDERLAND MUSIC is unreachable. Nothing was charged.'), { status: 0 });
    }
    const body = await r.json().catch(() => ({}));
    if (!r.ok) throw Object.assign(new Error((body && body.error) || 'MUSIC declined this (' + r.status + ').'), { status: r.status, data: body });
    if (body && body.balance != null) state.balance = body.balance;
    else if (body && body.wallet && body.wallet.balance != null) state.balance = body.wallet.balance;
    return body;
  }

  function canNativeHls() {
    try { return document.createElement('video').canPlayType('application/vnd.apple.mpegurl') !== ''; } catch (e) { return false; }
  }

  WT.bridge = {
    probe, connected, paymentsLive, balance, pushKey, canNativeHls,
    get error() { return state.error; },
    get info() { return state.info; },
    tip(payload) { return send('POST', '/bridge/tip', payload); },
    unlock(payload) { return send('POST', '/bridge/unlock', payload); },
    joinClub(payload) { return send('POST', '/bridge/club', payload); },
    pullCollab() { return send('GET', '/bridge/collab'); },
    pushRequest(request) { return send('POST', '/bridge/collab/requests', request); },
    respond(id, accept) { return send('POST', '/bridge/collab/requests/' + encodeURIComponent(id), { accept: !!accept }); },
    show(id) { return send('GET', '/bridge/live/' + encodeURIComponent(id)); },
    search(q) { const p = new URLSearchParams(q || {}); return send('GET', '/bridge/search?' + p.toString()); },
    events() { return send('GET', '/bridge/events'); },
    rsvp(id, on) { return send('POST', '/bridge/events/' + encodeURIComponent(id) + '/rsvp', { on: !!on }); },
    wrapped() { return send('GET', '/bridge/wrapped'); },
  };
})(window.WT = window.WT || {});
