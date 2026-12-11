/* WUNDERLAND TV shell: top bar, sidebar, search suggestions, notifications, account menu, router, keyboard, boot. */
(function (WT) {
  const { $, $$, esc, icon, logoMark, fmtCount, ago } = WT.u;
  const st = () => WT.store.S;

  WT.applyTheme = function () {
    const s = st().settings; const dark = s.theme === 'graphite' || (s.theme === 'device' && matchMedia('(prefers-color-scheme: dark)').matches);
    document.documentElement.dataset.theme = dark ? 'graphite' : 'pearl';
    const meta = document.querySelector('meta[name="theme-color"]');
    if (meta) meta.setAttribute('content', dark ? '#0e0e0e' : '#f3f3f1');
    document.body.classList.toggle('reduce-motion', !!s.reduceMotion);
    document.body.classList.toggle('no-gray', !s.grayscale);
    document.body.classList.toggle('side-mini', !!s.sidebarMini);
  };
  matchMedia('(prefers-color-scheme: dark)').addEventListener('change', () => WT.applyTheme());

  /* ---------- top bar ---------- */
  function topbar() {
    const acc = WT.store.me(); const unread = WT.store.notifications().filter((n) => n.unread).length;
    $('#topbar').innerHTML = `<div class="tb-left"><button class="icon-btn" data-menu aria-label="Menu">${icon('menu')}</button><a class="logo" href="#/" aria-label="WUNDERLAND TV home">${logoMark()}<span class="logo-word"><b>WUNDERLAND</b><small>TV ${esc((WT.logic && WT.logic.VERSION) || '')}</small></span></a>${WT.glyph ? WT.glyph(5) : ''}</div>
      <div class="tb-center"><button class="icon-btn m-back" data-sclose aria-label="Close search" style="display:none">${icon('chevl')}</button><form class="search" role="search"><div class="search-box"><input id="q" name="q" autocomplete="off" placeholder="Search" aria-label="Search" value="${esc(new URLSearchParams(location.hash.split('?')[1] || '').get('q') || '')}"><button type="button" class="search-clear hidden" aria-label="Clear">${icon('close')}</button></div><button class="search-go" aria-label="Search">${icon('search')}</button><div class="suggest hidden"></div></form></div>
      <div class="tb-right"><button class="icon-btn m-search-btn" data-sopen aria-label="Search">${icon('search')}</button>
        <button class="icon-btn" data-theme-toggle aria-label="Toggle dark mode" title="Dark mode">${icon(document.documentElement.dataset.theme === 'graphite' ? 'spark' : 'moon')}</button>
        <a class="icon-btn music-jump" href="${esc((WT.logic && WT.logic.musicOrigin('', location.hostname)) || 'https://music.wunderland.gg')}" target="_blank" rel="noopener" aria-label="WUNDERLAND MUSIC" title="WUNDERLAND MUSIC">${icon('note')}</a>
        <button class="btn create" data-upload aria-label="Create">${icon('plus')}<span class="create-label">Create</span></button>
        <button class="icon-btn" data-bellpanel aria-label="Notifications">${icon('bell')}${acc && unread ? `<span class="badge">${unread > 9 ? '9+' : unread}</span>` : ''}</button>
        ${acc ? `<button class="avatar-btn" data-profile aria-label="Account">${WT.ui.accHex(acc, 34)}</button>` : `<button class="btn line" data-signin>${icon('user')} Sign in</button>`}</div>`;
    wireSearch();
  }
  function wireSearch() {
    const form = $('#topbar .search'), inp = $('#q'), box = $('#topbar .suggest'), clr = $('#topbar .search-clear');
    let sel = -1, items = [];
    const u = () => WT.store.U();
    const build = () => {
      const v = inp.value.trim().toLowerCase(); clr.classList.toggle('hidden', !v);
      let list = [];
      if (!v) list = (u() ? u().searches : []).slice(0, 8).map((s) => ({ t: s, hist: true }));
      else {
        const pool = new Set();
        (u() ? u().searches : []).filter((s) => s.toLowerCase().startsWith(v)).forEach((s) => pool.add('H' + s));
        WT.store.allVideos({ feed: true }).forEach((x) => { const t = x.title.toLowerCase(); if (t.includes(v)) pool.add(x.title.replace(/#shorts/i, '').replace(/[—:.].*$/, '').trim().toLowerCase()); x.tags.forEach((tg) => { if (tg.startsWith(v)) pool.add(tg); }); });
        WT.store.allChannels().forEach((c) => { if (c.name.toLowerCase().includes(v)) pool.add(c.name.toLowerCase()); });
        list = [...pool].slice(0, 10).map((s) => (s[0] === 'H' && s.length > 1 && (u() ? u().searches.includes(s.slice(1)) : false) ? { t: s.slice(1), hist: true } : { t: s }));
      }
      items = list; sel = -1;
      if (!list.length) { box.classList.add('hidden'); return; }
      box.innerHTML = list.map((it, i) => `<a data-i="${i}">${icon(it.hist ? 'history' : 'search')}<span>${hl(it.t, v)}</span>${it.hist ? `<span class="rm" data-rm="${esc(it.t)}">Remove</span>` : ''}</a>`).join('');
      box.classList.remove('hidden');
    };
    const hl = (t, v) => { if (!v) return esc(t); const i = t.toLowerCase().indexOf(v); return i < 0 ? `<b>${esc(t)}</b>` : esc(t.slice(0, i + v.length)) + `<b>${esc(t.slice(i + v.length))}</b>`; };
    const go = (text) => { text = text.trim(); if (!text) return; WT.store.addSearch(text); box.classList.add('hidden'); inp.blur(); $('#topbar').classList.remove('searching'); WT.go('#/results?q=' + encodeURIComponent(text)); };
    inp.addEventListener('focus', build); inp.addEventListener('input', build);
    inp.addEventListener('keydown', (e) => {
      if (e.key === 'ArrowDown' || e.key === 'ArrowUp') { e.preventDefault(); if (!items.length) return; sel = (sel + (e.key === 'ArrowDown' ? 1 : -1) + items.length) % items.length; $$('a', box).forEach((a, i) => a.classList.toggle('sel', i === sel)); inp.value = items[sel].t; }
      if (e.key === 'Escape') { box.classList.add('hidden'); inp.blur(); }
    });
    inp.addEventListener('blur', () => setTimeout(() => box.classList.add('hidden'), 150));
    box.addEventListener('mousedown', (e) => { e.preventDefault(); const rm = e.target.closest('[data-rm]'); if (rm) { WT.store.removeSearch(rm.dataset.rm); build(); return; } const a = e.target.closest('[data-i]'); if (a) { inp.value = items[+a.dataset.i].t; go(inp.value); } });
    form.addEventListener('submit', (e) => { e.preventDefault(); go(inp.value); });
    clr.onclick = () => { inp.value = ''; inp.focus(); build(); };
  }
  document.addEventListener('click', (e) => {
    const t = e.target;
    if (t.closest('[data-theme-toggle]')) { const s = st().settings; s.theme = document.documentElement.dataset.theme === 'graphite' ? 'pearl' : 'graphite'; WT.store.save(); WT.applyTheme(); topbar(); return; }
    if (t.closest('[data-menu]')) toggleSidebar();
    if (t.closest('#scrim')) document.body.classList.remove('drawer-open', 'side-forced');
    if (t.closest('[data-sopen]')) { $('#topbar').classList.add('searching'); $('#topbar .m-back').style.display = 'inline-grid'; setTimeout(() => $('#q').focus(), 20); }
    if (t.closest('[data-sclose]')) { $('#topbar').classList.remove('searching'); $('#topbar .m-back').style.display = 'none'; }
    const bp = t.closest('[data-bellpanel]'); if (bp) notifPanel(bp);
    const pf = t.closest('[data-profile]'); if (pf) profileMenu(pf);
    if (t.closest('.sidebar a') && (innerWidth <= 792 || document.body.classList.contains('watch-page'))) document.body.classList.remove('drawer-open');
  });
  function toggleSidebar() {
    const w = innerWidth;
    if (w <= 792 || document.body.classList.contains('watch-page')) document.body.classList.toggle('drawer-open');
    else if (w <= 1312) { document.body.classList.toggle('side-forced'); document.body.classList.toggle('drawer-open', document.body.classList.contains('side-forced')); }
    else { st().settings.sidebarMini = !st().settings.sidebarMini; WT.store.save(); WT.applyTheme(); }
  }
  function notifPanel(anchor) {
    if (!WT.ui.requireAuth('Sign in to see notifications from your subscriptions.')) return;
    const list = WT.store.notifications();
    const el = WT.ui.menu(anchor, `<div class="notif-head"><span>Notifications</span><span style="display:flex;gap:4px"><button data-act="readall" style="width:auto;padding:4px 8px">Mark all read</button><a href="#/settings" style="width:auto;padding:6px">${icon('gear')}</a></span></div>
      ${list.length ? list.map((n) => { const v = n.vid ? WT.store.getVideo(n.vid) : null; return `<a class="notif ${n.unread ? 'unread' : ''}" href="${v ? (v.short ? '#/snips/' : '#/watch/') + esc(v.id) : '#/'}" data-nid="${esc(n.id)}">${WT.ui.chHex(n.ch, 44)}<span class="ntext">${n.text}<small>${ago(n.ts)}</small></span>${v ? `<img src="${esc(v.thumb)}" alt="">` : ''}</a>`; }).join('') : '<div class="notif-empty">Your notifications live here. Subscribe to channels to get notified about new videos.</div>'}`,
      { cls: 'notif-panel', onAct: (a) => { if (a === 'readall') { WT.store.markRead('all'); topbar(); sidebar(); } } });
    if (el) el.addEventListener('click', (e) => { const a = e.target.closest('[data-nid]'); if (a) { WT.store.markRead([a.dataset.nid]); setTimeout(() => { topbar(); sidebar(); }, 0); } });
  }
  function profileMenu(anchor) {
    const acc = WT.store.me(); const s = st().settings;
    WT.ui.menu(anchor, `<div class="mh">${WT.ui.accHex(acc, 42)}<div><b>${esc(acc.name)}</b><small>${esc(acc.handle)}</small><br><a href="#/channel/${esc(acc.ch)}">View your channel</a></div></div><hr>
      <a href="${esc(WT.account.manageUrl())}" target="_blank" rel="noopener">${icon('gear')}<span>Manage WUNDERLAND Account</span></a>
      <button data-act="signout">${icon('signout')}<span>Sign out (TV + Music)</span></button><hr>
      <a href="#/studio">${icon('studio')}<span>WUNDERLAND TV Studio</span></a>
      <a href="#/library">${icon('library')}<span>You</span></a><hr>
      <div class="msec">Appearance</div>
      ${[['pearl', 'Pearl (light)'], ['graphite', 'Graphite (dark)'], ['device', 'Match device']].map(([k, l]) => `<button data-act="theme:${k}">${icon(k === 'graphite' ? 'moon' : k === 'device' ? 'gear' : 'spark')}<span>${l}</span>${s.theme === k ? `<span class="tick">${icon('check')}</span>` : ''}</button>`).join('')}<hr>
      <a href="#/settings">${icon('gear')}<span>Settings</span></a>
      <button data-act="keys">${icon('keyboard')}<span>Keyboard shortcuts</span></button>`, {
      onAct: (a) => {
        if (a === 'signout') WT.store.signOut().then(() => { WT.emit('account'); WT.toast('Signed out'); }, (e) => WT.toast(e.message));
        if (a === 'keys') WT.ui.shortcuts();
        if (a.startsWith('theme:')) { s.theme = a.slice(6); WT.store.save(); WT.applyTheme(); }
      } });
  }
  /* ---------- sidebar ---------- */
  let lastCatsKey = null;
  const currentCats = () => [...new Set(WT.store.allVideos({ feed: true }).filter((v) => !v.short).map((v) => v.cat))].sort();
  const CAT_ICON = { Cinema: 'film', Animation: 'spark', 'Sci-Fi': 'globe', Llamas: 'hex', Archive: 'library', Trailers: 'trend', Nature: 'globe', Music: 'vol', Education: 'library', 'Behind the scenes': 'studio' };
  function sidebar() {
    const u = WT.store.U(); const acc = WT.store.me();
    const item = (href, ic, label, extra = '') => `<a class="side-item" href="${href}" data-nav="${href}">${ic}<span>${esc(label)}</span>${extra}</a>`;
    const chans = u ? u.subs.map((id) => WT.store.getChannel(id)).filter(Boolean) : [];
    const newIds = new Set(WT.store.notifications().filter((n) => n.unread && n.vid).map((n) => n.ch && n.ch.id));
    const exploreCats = currentCats(); lastCatsKey = exploreCats.join('|');
    const musicHref = (WT.logic && WT.logic.musicOrigin('', location.hostname)) || 'https://music.wunderland.gg';
    $('#sidebar').innerHTML = `<div class="side-sec rail-sec">${item('#/', icon('home'), 'Home')}${item('#/snips', icon('shorts'), 'Snips')}${item('#/subscriptions', icon('subs'), 'Subscriptions')}${item('#/live', icon('spark'), 'Live')}${item('#/library', icon('library'), 'You')}</div>
      ${acc ? `<div class="side-sec"><div class="side-title">You ›</div>${item('#/channel/' + acc.ch, icon('user'), 'Your channel')}${item('#/history', icon('history'), 'History')}${item('#/playlists', icon('playlist'), 'Playlists')}${item('#/studio', icon('studio'), 'Your videos')}${item('#/playlist/WL', icon('clock'), 'Watch later')}${item('#/playlist/LL', icon('like'), 'Liked videos')}
        ${u.playlists.slice(0, 5).map((p) => item('#/playlist/' + p.id, icon('list'), p.name)).join('')}</div>
        <div class="side-sec"><div class="side-title">Subscriptions</div>${chans.map((c) => item('#/channel/' + c.id, WT.ui.chHex(c, 24), c.name, newIds.has(c.id) ? '<span class="dot" title="New videos"></span>' : '')).join('') || '<p class="muted" style="padding:0 12px;font-size:12.5px">No subscriptions yet.</p>'}${chans.length ? item('#/subscriptions/manage', icon('list'), 'All subscriptions') : ''}</div>`
        : `<div class="side-sec side-signin">Sign in to like videos, comment, and subscribe.<br><button class="btn line" data-signin>${icon('user')} Sign in</button></div>`}
      ${exploreCats.length ? `<div class="side-sec"><div class="side-title">Explore</div>${exploreCats.map((c) => item('#/home?c=' + encodeURIComponent(c), icon(CAT_ICON[c] || 'hex'), c)).join('')}</div>` : ''}
      <div class="side-sec">${item('#/radio', icon('vol'), 'Radio')}${item('#/wrapped', icon('spark'), 'Wrapped')}${item('#/events', icon('clock'), 'Events')}${item('#/alerts', icon('bell'), 'Alerts')}${item('#/collab', icon('users'), 'Collab')}${item('#/downloads', icon('download'), 'Downloads')}${item('#/schedule', icon('clock'), 'Schedule')}${item('#/changelog', icon('list'), 'Changelog')}${item('#/settings', icon('gear'), 'Settings')}<a class="side-item" href="${esc(musicHref)}" target="_blank" rel="noopener">${icon('note')}<span>WUNDERLAND MUSIC</span></a><a class="side-item" href="#" data-shortcuts>${icon('keyboard')}<span>Shortcuts</span></a></div>
      <div class="side-foot"><b>WUNDERLAND TV ${esc((WT.logic && WT.logic.VERSION) || '')}</b>About · Press · Terms · Privacy<br>A video platform in the Wunderland style.<br>© ${new Date().getFullYear()} WUNDERLAND TV · tv.wunderland.gg</div>`;
    markActive();
  }
  function markActive() {
    const h = location.hash || '#/';
    $$('#sidebar .side-item').forEach((a) => { const n = a.dataset.nav; if (!n) return; const on = n === '#/' ? h === '#/' || h === '#' || h === '' : h === n || (h.startsWith(n) && !n.includes('?') && n.length > 2 && ['/', '?', undefined].includes(h[n.length])); a.classList.toggle('on', on); });
  }

  /* ---------- router ---------- */
  let cleanup = null, lastNonWatch = '#/';
  WT.route = function () {
    const raw = location.hash.slice(1) || '/';
    const [path, qs] = raw.split('?');
    const parts = path.split('/').filter(Boolean).map(decodeURIComponent);
    const q = new URLSearchParams(qs || '');
    let view = parts[0] || 'home';
    if (view === 'shorts') { history.replaceState(null, '', location.hash.replace('#/shorts', '#/snips')); view = 'snips'; } // old links
    if (view === 'home' && !parts.length) view = 'home';
    WT.ui.closeMenu();
    $$('.modal-back').forEach((m) => m._close && m._close());
    if (cleanup) { try { cleanup(); } catch (e) { console.error(e); } cleanup = null; }
    // player: move to mini when leaving the watch page while playing
    const P = WT.player;
    if (view !== 'watch' && P.current && !P.isMini) {
      if ((!P.video.paused || WT._forceMini) && view !== 'snips') P.toMini(); else P.stop();
    } else if (view === 'snips' && P.isMini) P.stop();
    WT._forceMini = false;
    if (view !== 'watch') lastNonWatch = location.hash || '#/';
    document.body.classList.remove('watch-page', 'drawer-open');
    const fn = WT.views[view] || WT.views.notfound;
    // fresh <main> per route so listeners attached by the previous view are dropped
    const oldMain = $('#main'); const main = oldMain.cloneNode(false); oldMain.replaceWith(main);
    document.title = 'WUNDERLAND TV';
    try { cleanup = fn(main, parts, q) || null; } catch (e) { console.error(e); main.innerHTML = `<div class="page"><div class="empty"><div class="display">Something <em>broke.</em></div><p>${esc(e.message)}</p><a class="btn" href="#/">Home</a></div></div>`; }
    if (view !== 'snips') window.scrollTo(0, 0);
    if (currentCats().join('|') !== lastCatsKey) sidebar(); else markActive();
    if (WT.v3) WT.v3.onRoute(view);
    const inp = $('#q'); if (inp && view === 'results') inp.value = q.get('q') || ''; else if (inp && document.activeElement !== inp) inp.value = '';
    maybeRefresh(view);
  };
  /* keep the shared catalog fresh: re-fetch on navigation when the cache is older than 15 s and re-render if something changed
     (never while watching, so playback isn't interrupted) */
  let refreshing = false;
  function maybeRefresh(view) {
    if (refreshing || Date.now() - WT.store.lastRefresh < 15000) return;
    refreshing = true;
    const at = location.hash;
    WT.store.refresh().then((changed) => {
      refreshing = false; if (!changed) return;
      topbar(); sidebar();
      if (location.hash === at && !['watch', 'snips', 'upload'].includes(view) && !document.querySelector('.modal-back') && !(document.activeElement && document.activeElement.closest('#main input, #main textarea'))) WT.route();
    }, () => { refreshing = false; });
  }
  async function poll() {
    if (document.hidden || !WT.store.me()) return;
    try { if (await WT.store.pollNotifications()) { topbar(); sidebar(); } } catch (e) { /* offline: try again later */ }
  }
  WT.views.upload = (main, parts, q) => { WT.views.studio(main, [], q); if (WT.ui.requireAuth('Sign in to upload videos.')) setTimeout(() => WT.upload(), 0); };
  WT.views.notfound = (main) => { main.innerHTML = `<div class="page"><div class="empty"><div class="display">404<em>.</em></div><p>This page isn’t part of the system.</p><a class="btn" href="#/">Return home →</a></div></div>`; };
  WT.on('gomini', () => { WT._forceMini = true; WT.go(lastNonWatch && !lastNonWatch.startsWith('#/watch') ? lastNonWatch : '#/'); });
  WT.on('account', () => { WT.applyTheme(); topbar(); sidebar(); WT.route(); });
  WT.on('subs', () => sidebar());
  WT.on('lists', () => sidebar());
  WT.on('notif', () => topbar());

  /* ---------- keyboard ---------- */
  document.addEventListener('keydown', (e) => {
    const t = e.target; const typing = t.closest && (t.closest('input, textarea, select, [contenteditable]'));
    if (typing || e.ctrlKey || e.metaKey || e.altKey) return;
    if (document.querySelector('.modal-back')) return;
    if (e.key === '/') { e.preventDefault(); const q = $('#q'); if (innerWidth <= 792) $('#topbar').classList.add('searching'); q.focus(); return; }
    if (e.key === '?') { WT.ui.shortcuts(); return; }
    if (WT.shortsKey && WT.shortsKey(e)) { e.preventDefault(); return; }
    const onWatch = document.body.classList.contains('watch-page');
    if ((onWatch || WT.player.isMini) && WT.player.handleKey(e)) { e.preventDefault(); }
  });

  /* ---------- boot ---------- */
  async function boot() {
    WT.applyTheme();
    WT.player = WT.createPlayer();
    try { await WT.store.init(); } catch (e) {
      $('#main').innerHTML = `<div class="page"><div class="empty"><div class="display">Can’t reach <em>WUNDERLAND TV.</em></div><p>${esc(e.message)}</p><button class="btn" onclick="location.reload()">Try again</button></div></div>`;
      return;
    }
    topbar(); sidebar();
    setInterval(poll, 45000);
    document.addEventListener('visibilitychange', () => { if (!document.hidden) poll(); });
    window.addEventListener('hashchange', WT.route);
    WT.route();
    if (WT.v3) WT.v3.onBoot();
    // allow dropping a video anywhere to start an upload
    document.addEventListener('dragover', (e) => { if (e.dataTransfer && [...e.dataTransfer.types].includes('Files') && !document.querySelector('.modal-back')) e.preventDefault(); });
    document.addEventListener('drop', (e) => { if (document.querySelector('.modal-back')) return; const f = e.dataTransfer && e.dataTransfer.files[0]; if (f && /^video\//.test(f.type)) { e.preventDefault(); WT.upload(f); } });
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', boot); else boot();
})(window.WT);
