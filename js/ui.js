/* WUNDERLAND TV UI kit: event bus, toasts, menus, modals, cards, hover previews. */
(function (WT) {
  const { $, $$, esc, h, icon, fmtTime, fmtCount, ago, verified, uid } = WT.u;
  const bus = {};
  WT.on = (n, f) => (bus[n] = bus[n] || []).push(f);
  WT.off = (n, f) => { bus[n] = (bus[n] || []).filter((x) => x !== f); };
  WT.emit = (n, d) => (bus[n] || []).slice().forEach((f) => { try { f(d); } catch (e) { console.error(e); } });
  WT.go = (hash) => { if (location.hash === hash) WT.route && WT.route(); else location.hash = hash; };

  /* ---------- toast ---------- */
  WT.toast = function (msg, action) {
    const box = $('#toasts');
    const t = h(`<div class="toast"><span>${esc(msg)}</span>${action ? `<button>${esc(action.label)}</button>` : ''}</div>`);
    if (action) t.querySelector('button').onclick = () => { action.fn(); t.remove(); };
    box.appendChild(t); while (box.children.length > 3) box.firstChild.remove();
    setTimeout(() => t.remove(), action ? 6000 : 3200);
  };

  /* ---------- popover menus ---------- */
  let openMenu = null;
  function closeMenu() { if (openMenu) { openMenu.el.remove(); openMenu.anchor && openMenu.anchor.classList.remove('open'); openMenu = null; } }
  function menu(anchor, html, opts = {}) {
    if (openMenu && openMenu.anchor === anchor) { closeMenu(); return null; }
    closeMenu();
    const el = h(`<div class="menu ${opts.cls || ''}" role="menu">${html}</div>`);
    document.body.appendChild(el);
    const place = () => {
      const r = anchor.getBoundingClientRect(); const w = el.offsetWidth, hh = el.offsetHeight;
      let left = opts.alignLeft ? r.left : r.right - w; left = Math.max(8, Math.min(left, innerWidth - w - 8));
      let top = r.bottom + 6; if (top + hh > innerHeight - 8) top = Math.max(8, r.top - hh - 6);
      el.style.left = left + 'px'; el.style.top = top + 'px';
      return r;
    };
    place();
    anchor.classList.add('open');
    openMenu = { el, anchor, place };
    el.addEventListener('click', (e) => { const b = e.target.closest('[data-act]'); if (b && opts.onAct) { e.preventDefault(); const keep = opts.onAct(b.dataset.act, b); if (!keep) closeMenu(); } else if (e.target.closest('a[href]')) closeMenu(); });
    return el;
  }
  document.addEventListener('mousedown', (e) => { if (openMenu && !openMenu.el.contains(e.target) && !openMenu.anchor.contains(e.target)) closeMenu(); });
  window.addEventListener('resize', closeMenu);
  document.addEventListener('scroll', (e) => { if (!openMenu || openMenu.el.contains(e.target)) return; const r = openMenu.place(); if (r.bottom < 0 || r.top > innerHeight || !openMenu.anchor.isConnected) closeMenu(); }, true);

  /* ---------- modals ---------- */
  function modal(title, body, opts = {}) {
    const back = h(`<div class="modal-back"><div class="modal ${opts.wide ? 'wide' : ''}" role="dialog" aria-modal="true"><div class="modal-head"><h2>${title}</h2><button class="icon-btn" data-close aria-label="Close">${icon('close')}</button></div><div class="modal-body"></div>${opts.foot ? `<div class="modal-foot">${opts.foot}</div>` : ''}</div></div>`);
    const b = back.querySelector('.modal-body'); if (typeof body === 'string') b.innerHTML = body; else b.appendChild(body);
    const close = () => { back.remove(); document.removeEventListener('keydown', onKey, true); opts.onClose && opts.onClose(); };
    const onKey = (e) => { if (e.key === 'Escape') { e.stopPropagation(); close(); } };
    document.addEventListener('keydown', onKey, true);
    back.addEventListener('mousedown', (e) => { if (e.target === back) close(); });
    back.querySelectorAll('[data-close]').forEach((x) => (x.onclick = close));
    back._close = close;
    document.body.appendChild(back);
    const f = back.querySelector('input:not([type=checkbox]):not([type=radio]):not([type=file]), textarea'); if (f && !opts.noFocus) setTimeout(() => f.focus(), 30);
    return { el: back, body: b, close, q: (s) => back.querySelector(s) };
  }
  function confirmBox(title, text, okLabel, fn) {
    const m = modal(title, `<p style="margin:0;color:var(--ink-2);font-size:14.5px;line-height:1.6">${text}</p>`, { foot: `<button class="btn ghost" data-close>Cancel</button><button class="btn solid" data-ok>${esc(okLabel)}</button>` });
    m.q('[data-ok]').onclick = () => { m.close(); fn(); };
  }
  function prompt(title, label, value, okLabel, fn, opts = {}) {
    const m = modal(title, `<label class="field"><span>${esc(label)}</span><input class="input" maxlength="${opts.max || 150}" value="${esc(value || '')}"></label>${opts.extra || ''}`, { foot: `<button class="btn ghost" data-close>Cancel</button><button class="btn solid" data-ok>${esc(okLabel)}</button>` });
    const inp = m.q('input'); const ok = () => { const v = inp.value.trim(); if (!v) { inp.focus(); return; } m.close(); fn(v, m); };
    m.q('[data-ok]').onclick = ok; inp.addEventListener('keydown', (e) => { if (e.key === 'Enter') ok(); });
    return m;
  }

  /* ---------- auth ---------- */
  function requireAuth(why) {
    if (WT.store.me()) return true;
    signIn(why); return false;
  }
  function accountRow(a) {
    const tag = a.wunderland ? 'WUNDERLAND Account' : 'This browser only';
    return `<button class="menu-like" data-acc="${esc(a.id)}" style="display:flex;align-items:center;gap:14px;width:100%;padding:12px 8px;border-bottom:1px solid var(--line);text-align:left">${hex(a.mono, 'mid', 42)}<span><b style="font-family:var(--display);display:block">${esc(a.name)}</b><small class="muted">${esc(a.handle)} · ${tag}</small></span></button>`;
  }
  function showAccError(root, msg) {
    const err = root.querySelector('.wl-acc-err');
    if (!err) return;
    if (!msg) { err.hidden = true; err.textContent = ''; return; }
    err.hidden = false; err.textContent = msg;
  }
  async function handleAuthResponse(m, r) {
    if (r.j && r.j.mfa) { m.close(); signInMfa(r.j.challenge); return; }
    if (r.status !== 200 || !r.j || !r.j.ok) { showAccError(m.body, (r.j && r.j.error) || 'Could not sign in.'); return false; }
    const u = await WT.account.finishAuth(r.j);
    m.close();
    WT.toast('Signed in as ' + ((u && (u.displayName || u.username)) || (WT.store.me() && WT.store.me().name) || 'you'));
    return true;
  }
  function signIn(why) {
    const S = WT.store.S;
    const musicUrl = (WT.account && WT.account.musicLoginUrl) ? WT.account.musicLoginUrl() : 'https://music.wunderland.gg/login';
    const m = modal('Sign in', `<p style="margin:0 0 16px;color:var(--ink-3)">${esc(why || 'Sign in with your WUNDERLAND Account. It also works on Wunderland Music.')} The two sites stay separate — only the account is shared.</p>
      <form id="wl-acc-form" class="wl-acc-form">
        <label><span class="wl-label">Email or username</span><input class="input" name="email" required autocomplete="username"></label>
        <label><span class="wl-label">Password</span><input class="input" name="password" type="password" required autocomplete="current-password"></label>
        <p class="wl-acc-err muted" hidden></p>
        <button class="btn solid" type="submit" style="width:100%;margin-top:8px">Sign in with WUNDERLAND Account</button>
      </form>
      <p class="muted" style="margin:12px 0 0;font-size:12.5px">New here? <button type="button" class="linklike" data-wl-signup>Create a WUNDERLAND Account</button>
      · or <a href="${esc(musicUrl)}">sign in on Music</a></p>
      <hr style="margin:16px 0;border:0;border-top:1px solid var(--line)">
      <p class="muted" style="margin:0 0 8px;font-size:12.5px">Local accounts stay on this browser only and are not your WUNDERLAND Account.</p>
      <div>${S.accounts.map(accountRow).join('')}</div>
      <button class="btn line" data-new style="margin-top:16px;width:100%">${icon('plus')} Create a local account</button>`);
    const form = m.body.querySelector('#wl-acc-form');
    form.addEventListener('submit', async (e) => {
      e.preventDefault();
      if (!WT.account) { showAccError(m.body, 'Account sign-in is unavailable.'); return; }
      const btn = form.querySelector('button[type=submit]');
      btn.disabled = true;
      showAccError(m.body, '');
      try {
        const fd = new FormData(form);
        const r = await WT.account.login({ email: String(fd.get('email') || ''), password: String(fd.get('password') || '') });
        await handleAuthResponse(m, r);
      } catch (err) {
        showAccError(m.body, 'Could not reach WUNDERLAND Account. Check your connection and try again.');
      } finally { btn.disabled = false; }
    });
    m.body.addEventListener('click', (e) => {
      const b = e.target.closest('[data-acc]'); if (b) { WT.store.switchTo(b.dataset.acc); m.close(); WT.toast('Signed in as ' + WT.store.me().name); WT.emit('account'); }
      if (e.target.closest('[data-new]')) { m.close(); newAccount(); }
      if (e.target.closest('[data-wl-signup]')) { m.close(); signUp(); }
    });
  }
  function signUp() {
    const m = modal('Create a WUNDERLAND Account', `<p style="margin:0 0 16px;color:var(--ink-3)">This account also signs you in on music.wunderland.gg. TV watch history and uploads stay on this device.</p>
      <form id="wl-acc-signup" class="wl-acc-form">
        <label><span class="wl-label">Email</span><input class="input" name="email" type="email" required autocomplete="email"></label>
        <label><span class="wl-label">Username</span><input class="input" name="username" required pattern="[a-zA-Z0-9_-]{3,30}" autocomplete="username"></label>
        <label><span class="wl-label">Display name</span><input class="input" name="displayName" autocomplete="name"></label>
        <label><span class="wl-label">Password (8+ characters)</span><input class="input" name="password" type="password" required minlength="8" autocomplete="new-password"></label>
        <p class="wl-acc-err muted" hidden></p>
        <button class="btn solid" type="submit" style="width:100%;margin-top:8px">Create account</button>
      </form>
      <p class="muted" style="margin:12px 0 0;font-size:12.5px"><button type="button" class="linklike" data-back>Back to sign in</button></p>`);
    m.body.querySelector('#wl-acc-signup').addEventListener('submit', async (e) => {
      e.preventDefault();
      const form = e.target, btn = form.querySelector('button[type=submit]');
      btn.disabled = true; showAccError(m.body, '');
      try {
        const fd = new FormData(form);
        const r = await WT.account.signup({ email: String(fd.get('email') || ''), username: String(fd.get('username') || ''), displayName: String(fd.get('displayName') || ''), password: String(fd.get('password') || '') });
        await handleAuthResponse(m, r);
      } catch (err) {
        showAccError(m.body, 'Could not reach WUNDERLAND Account. Check your connection and try again.');
      } finally { btn.disabled = false; }
    });
    m.body.addEventListener('click', (e) => { if (e.target.closest('[data-back]')) { m.close(); signIn(); } });
  }
  function signInMfa(challenge) {
    const m = modal('Two-factor authentication', `<p style="margin:0 0 16px;color:var(--ink-3)">Enter the 6-digit code from your authenticator app, or a recovery code.</p>
      <form id="wl-acc-mfa" class="wl-acc-form">
        <label><span class="wl-label">Authentication code</span><input class="input" name="code" required autocomplete="one-time-code" inputmode="numeric" style="text-align:center;letter-spacing:.3em;font-size:20px"></label>
        <p class="wl-acc-err muted" hidden></p>
        <button class="btn solid" type="submit" style="width:100%;margin-top:8px">Verify</button>
      </form>`);
    m.body.querySelector('#wl-acc-mfa').addEventListener('submit', async (e) => {
      e.preventDefault();
      const form = e.target, btn = form.querySelector('button[type=submit]');
      btn.disabled = true; showAccError(m.body, '');
      try {
        const r = await WT.account.mfa(challenge, String(new FormData(form).get('code') || ''));
        await handleAuthResponse(m, r);
      } catch (err) {
        showAccError(m.body, 'Could not reach WUNDERLAND Account. Check your connection and try again.');
      } finally { btn.disabled = false; }
    });
  }
  function newAccount() {
    prompt('Create account', 'Display name', '', 'Create', (name) => { WT.store.addAccount(name); WT.toast('Welcome, ' + name + '.'); WT.emit('account'); });
  }

  /* ---------- pieces ---------- */
  const TONES = ['', 'mid', 'dark'];
  function hex(mono, tone, size, extra = '') { return `<span class="hex ${tone || ''}" style="--s:${size || 36}px" ${extra}>${esc(mono || '?')}</span>`; }
  function chHex(ch, size) { if (!ch) return hex('?', '', size); const tone = TONES[WT.u.hashStr(ch.id) % 3]; return hex(ch.mono, tone, size); }
  function accHex(acc, size) { if (!acc) return `<span class="hex" style="--s:${size || 32}px">${icon('user')}</span>`; return hex(acc.mono, 'dark', size); }
  function durBadge(v) { return v.short ? '<span class="dur">SHORT</span>' : `<span class="dur">${fmtTime(v.duration)}</span>`; }
  function progBar(v) { const p = WT.store.progressOf(v.id); return p > 0.02 ? `<span class="prog"><i style="width:${Math.round(p * 100)}%"></i></span>` : ''; }
  function thumbHTML(v, opts = {}) {
    const vis = !v.seed && v.visibility !== 'public' ? `<span class="vis">${esc(v.visibility)}</span>` : '';
    return `<a class="thumb" href="#/watch/${esc(v.id)}${opts.q || ''}" data-vid="${esc(v.id)}"><img loading="lazy" src="${esc(v.thumb)}" alt="">${vis}${durBadge(v)}${progBar(v)}${opts.hint !== false && WT.store.S.settings.hoverPreview ? '<span class="hover-hint">Keep hovering to play</span>' : ''}</a>`;
  }
  function metaLine(v) { return `${fmtCount(v.views)} views · ${ago(v.published)}`; }
  function chLink(ch) { return ch ? `<a href="#/channel/${esc(ch.id)}">${esc(ch.name)}</a>${ch.verified ? verified() : ''}` : ''; }
  function card(v, i = 0) {
    const ch = WT.store.getChannel(v.ch);
    return `<div class="card" style="animation-delay:${Math.min(i, 12) * 30}ms">${thumbHTML(v)}
      <div class="card-body"><a href="#/channel/${esc(v.ch)}">${chHex(ch, 38)}</a><div class="card-text"><a href="#/watch/${esc(v.id)}"><h3 class="card-title" title="${esc(v.title)}">${esc(v.title)}</h3></a>
      <div class="card-meta">${chLink(ch)}<br>${metaLine(v)}</div></div>
      <button class="icon-btn sm kebab" data-vmenu="${esc(v.id)}" aria-label="More actions">${icon('more')}</button></div></div>`;
  }
  function rcard(v, opts = {}) {
    const ch = WT.store.getChannel(v.ch);
    return `<div class="rcard ${opts.now ? 'now' : ''}">${thumbHTML(v, { hint: false, q: opts.q })}<div><a href="#/watch/${esc(v.id)}${opts.q || ''}"><h3 title="${esc(v.title)}">${esc(v.title)}</h3></a><p>${chLink(ch)}</p><p>${metaLine(v)}</p></div><button class="icon-btn sm kebab" data-vmenu="${esc(v.id)}">${icon('more')}</button></div>`;
  }
  function hcard(v, opts = {}) {
    const ch = WT.store.getChannel(v.ch);
    return `<div class="hcard">${thumbHTML(v, { hint: false })}<div><a href="#/watch/${esc(v.id)}"><h3>${esc(v.title)}</h3></a><div class="meta">${metaLine(v)}</div>
      <div class="ch"><a href="#/channel/${esc(v.ch)}">${chHex(ch, 24)}</a>${chLink(ch)}</div><div class="snip">${esc(v.desc.split('\n')[0])}</div>
      ${opts.tags ? `<div class="tags">${v.captions ? '<span class="tag">CC</span>' : ''}${WT.u.parseChapters(v.desc, v.duration).length ? '<span class="tag">Chapters</span>' : ''}${Date.now() - v.published < 7 * 86400000 ? '<span class="tag">New</span>' : ''}</div>` : ''}</div>
      ${opts.remove ? `<button class="icon-btn rm-x" data-rmhist="${esc(v.id)}" aria-label="Remove from history">${icon('close')}</button>` : `<button class="icon-btn sm kebab" data-vmenu="${esc(v.id)}">${icon('more')}</button>`}</div>`;
  }
  function scard(v, i = 0) {
    return `<a class="scard" href="#/shorts/${esc(v.id)}" style="animation-delay:${Math.min(i, 10) * 30}ms"><div class="sthumb"><img loading="lazy" src="${esc(v.thumbV || v.thumb)}" alt=""><span class="views">${fmtCount(v.views)} views</span></div><h3>${esc(v.title)}</h3><p>${esc((WT.store.getChannel(v.ch) || {}).name || '')}</p></a>`;
  }
  function plcard(p) {
    const first = p.items.map((id) => WT.store.getVideo(id)).find(Boolean);
    const img = first ? `<img src="${esc(first.thumb)}" alt="">` : '';
    const owner = p.channel ? p.channel.name : p.owner ? p.owner.name : '';
    return `<div class="plcard"><div class="stack"><a class="thumb" href="#/${first ? 'watch/' + esc(first.id) + '?list=' + esc(p.id) : 'playlist/' + esc(p.id)}">${img || '<span></span>'}<span class="count">${icon('playlist')}${p.items.length} videos</span></a></div>
      <a href="#/playlist/${esc(p.id)}"><h3>${esc(p.name)}</h3></a><p>${esc(owner)}${p.vis && p.vis !== 'public' ? ' · ' + esc(p.vis) : ''}</p><p class="va"><a href="#/playlist/${esc(p.id)}">View full playlist</a></p></div>`;
  }
  function subBtn(chId, opts = {}) {
    const ch = WT.store.getChannel(chId);
    if (ch && ch.own) return `<a class="btn" href="#/studio">${icon('studio')} Manage videos</a>`;
    const on = WT.store.isSubbed(chId); const bell = on ? WT.store.U().bells[chId] || 'personalized' : '';
    return `<span class="subwrap" style="display:inline-flex;gap:6px"><button class="btn ${on ? '' : 'solid'} ${opts.sm ? 'sm' : ''}" data-sub="${esc(chId)}">${on ? 'Subscribed' : 'Subscribe'}</button>${on ? `<button class="btn icon ${opts.sm ? 'sm' : ''}" data-bell="${esc(chId)}" aria-label="Notification settings">${icon(bell === 'all' ? 'bellall' : bell === 'none' ? 'belloff' : 'bell')}</button>` : ''}</span>`;
  }

  /* ---------- global delegated handlers ---------- */
  document.addEventListener('click', (e) => {
    const t = e.target;
    const sub = t.closest('[data-sub]');
    if (sub) {
      e.preventDefault(); const id = sub.dataset.sub;
      if (!requireAuth('Sign in to subscribe to this channel.')) return;
      const ch = WT.store.getChannel(id);
      if (WT.store.isSubbed(id)) confirmBox('Unsubscribe', `Unsubscribe from <b>${esc(ch.name)}</b>?`, 'Unsubscribe', () => { WT.store.toggleSub(id); WT.emit('subs', id); WT.toast('Subscription removed'); });
      else { WT.store.toggleSub(id); WT.emit('subs', id); WT.toast('Subscribed to ' + ch.name, { label: 'Undo', fn: () => { WT.store.toggleSub(id); WT.emit('subs', id); } }); }
      return;
    }
    const bell = t.closest('[data-bell]');
    if (bell) {
      e.preventDefault(); const id = bell.dataset.bell; const cur = WT.store.U().bells[id] || 'personalized';
      menu(bell, ['all', 'personalized', 'none'].map((k) => `<button data-act="${k}">${icon(k === 'all' ? 'bellall' : k === 'none' ? 'belloff' : 'bell')}<span>${k === 'all' ? 'All' : k === 'none' ? 'None' : 'Personalized'}</span>${cur === k ? `<span class="tick">${icon('check')}</span>` : ''}</button>`).join('') + `<hr><button data-act="unsub">${icon('close')}<span>Unsubscribe</span></button>`, {
        onAct: (a) => { if (a === 'unsub') { WT.store.toggleSub(id); WT.emit('subs', id); WT.toast('Subscription removed'); return; } WT.store.U().bells[id] = a; WT.store.save(); WT.emit('subs', id); WT.toast(a === 'all' ? "You'll get all notifications" : a === 'none' ? "You won't get notifications" : 'Personalized notifications'); } });
      return;
    }
    const vm = t.closest('[data-vmenu]');
    if (vm) { e.preventDefault(); e.stopPropagation(); videoMenu(vm, vm.dataset.vmenu); return; }
    const seek = t.closest('[data-seek]');
    if (seek) {
      e.preventDefault(); const s = +seek.dataset.seek; const scope = seek.closest('[data-seek-vid]');
      const vid = scope ? scope.dataset.seekVid : WT.player.current && WT.player.current.id;
      if (WT.player.current && WT.player.current.id === vid) { WT.player.seekTo(s); window.scrollTo({ top: 0, behavior: 'smooth' }); } else if (vid) WT.go(`#/watch/${vid}?t=${s}`);
    }
  });

  function videoMenu(anchor, vid) {
    const v = WT.store.getVideo(vid); if (!v) return;
    const u = WT.store.U(); const inWL = u && u.watchLater.includes(vid);
    menu(anchor, `<button data-act="wl">${icon('clock')}<span>${inWL ? 'Remove from Watch later' : 'Save to Watch later'}</span></button>
      <button data-act="pl">${icon('save')}<span>Save to playlist</span></button>
      <button data-act="share">${icon('share')}<span>Share</span></button><hr>
      <button data-act="hide">${icon('hide')}<span>Not interested</span></button>
      <button data-act="ch">${icon('user')}<span>Go to channel</span></button>`, {
      onAct: (a) => {
        if (a === 'wl') toggleWL(vid);
        if (a === 'pl') saveModal(vid);
        if (a === 'share') shareModal(v);
        if (a === 'ch') WT.go('#/channel/' + v.ch);
        if (a === 'hide') { if (!requireAuth('Sign in to tune your recommendations.')) return; u.hidden.push(vid); WT.store.save(); const c = anchor.closest('.card,.rcard,.hcard'); if (c) c.style.display = 'none'; WT.toast('Video removed from your feed', { label: 'Undo', fn: () => { u.hidden = u.hidden.filter((x) => x !== vid); WT.store.save(); if (c) c.style.display = ''; } }); }
      } });
  }
  function toggleWL(vid) {
    if (!requireAuth('Sign in to save videos to Watch later.')) return;
    const u = WT.store.U(); const i = u.watchLater.indexOf(vid);
    if (i >= 0) { u.watchLater.splice(i, 1); WT.toast('Removed from Watch later'); } else { u.watchLater.push(vid); WT.toast('Saved to Watch later', { label: 'Undo', fn: () => { u.watchLater = u.watchLater.filter((x) => x !== vid); WT.store.save(); } }); }
    WT.store.save(); WT.emit('lists');
  }
  function saveModal(vid) {
    if (!requireAuth('Sign in to save videos to playlists.')) return;
    const u = WT.store.U();
    const render = () => `<div class="pl-checks"><label class="check"><input type="checkbox" data-pl="WL" ${u.watchLater.includes(vid) ? 'checked' : ''}> Watch later <span class="muted" style="margin-left:auto">${icon('lock')}</span></label>
      ${u.playlists.map((p) => `<label class="check"><input type="checkbox" data-pl="${esc(p.id)}" ${p.items.includes(vid) ? 'checked' : ''}> ${esc(p.name)} <span class="muted" style="margin-left:auto">${icon(p.vis === 'public' ? 'globe' : p.vis === 'unlisted' ? 'link' : 'lock')}</span></label>`).join('')}</div>
      <div class="newpl" style="margin-top:14px;border-top:1px solid var(--line);padding-top:14px"><button class="btn line" data-newpl style="width:100%">${icon('plus')} New playlist</button></div>`;
    const m = modal('Save video to…', render());
    m.body.addEventListener('change', (e) => {
      const c = e.target.closest('[data-pl]'); if (!c) return; const id = c.dataset.pl;
      const arr = id === 'WL' ? u.watchLater : u.playlists.find((p) => p.id === id).items;
      if (c.checked) { if (!arr.includes(vid)) arr.push(vid); } else { const i = arr.indexOf(vid); if (i >= 0) arr.splice(i, 1); }
      const p = u.playlists.find((x) => x.id === id); if (p) p.updated = Date.now();
      WT.store.save(); WT.toast((c.checked ? 'Added to ' : 'Removed from ') + (id === 'WL' ? 'Watch later' : p.name)); WT.emit('lists');
    });
    m.body.addEventListener('click', (e) => {
      if (!e.target.closest('[data-newpl]')) return;
      const box = m.q('.newpl');
      box.innerHTML = `<label class="field"><span>Name</span><input class="input" maxlength="150" placeholder="Enter playlist title…"></label><label class="field"><span>Visibility</span><select class="select"><option value="private">Private</option><option value="unlisted">Unlisted</option><option value="public">Public</option></select></label><div style="display:flex;justify-content:flex-end"><button class="btn solid" data-create>Create</button></div>`;
      box.querySelector('input').focus();
      const create = () => { const name = box.querySelector('input').value.trim(); if (!name) return; const p = { id: uid('pl'), name, desc: '', vis: box.querySelector('select').value, items: [vid], created: Date.now(), updated: Date.now() }; u.playlists.unshift(p); WT.store.save(); m.close(); WT.toast('Saved to ' + name); WT.emit('lists'); };
      box.querySelector('[data-create]').onclick = create; box.querySelector('input').onkeydown = (ev) => { if (ev.key === 'Enter') create(); };
    });
  }
  function shareModal(v, t) {
    const url = (tt) => WT.shareURL((v.short ? '#/shorts/' : '#/watch/') + v.id + (tt ? '?t=' + Math.floor(tt) : ''));
    const cur = t != null ? t : WT.player.current && WT.player.current.id === v.id ? WT.player.video.currentTime : 0;
    const m = modal('Share', `<div class="share-targets">
        <button data-x="embed"><span class="hex dark" style="--s:56px">${icon('code')}</span>Embed</button>
        <a href="mailto:?subject=${encodeURIComponent(v.title)}&body=${encodeURIComponent(url())}"><span class="hex mid" style="--s:56px">${icon('mail')}</span>Email</a>
        <button data-x="copy2"><span class="hex" style="--s:56px">${icon('link')}</span>Copy link</button>
        <button data-x="native" ${navigator.share ? '' : 'hidden'}><span class="hex mid" style="--s:56px">${icon('share')}</span>More</button></div>
      <div class="share-row"><input class="input" readonly value="${esc(url())}"><button class="btn solid" data-x="copy" style="height:auto">Copy</button></div>
      <label class="check" style="margin-top:14px"><input type="checkbox" data-x="start"> Start at <b style="margin-left:4px">${fmtTime(cur)}</b></label>
      <div class="embed hidden" style="margin-top:14px"><label class="field"><span>Embed code (static preview)</span><textarea class="textarea" readonly style="min-height:80px;font-size:12px">&lt;iframe width="560" height="315" src="${esc(WT.shareURL('#/watch/' + v.id))}" title="${esc(v.title)}" frameborder="0" allowfullscreen&gt;&lt;/iframe&gt;</textarea></label></div>`, { noFocus: true });
    const inp = m.q('.share-row input');
    const copy = async () => { const text = inp.value; try { await navigator.clipboard.writeText(text); } catch (e) { inp.select(); document.execCommand('copy'); } WT.toast('Link copied to clipboard'); };
    m.body.addEventListener('click', (e) => { const x = e.target.closest('[data-x]'); if (!x) return; const a = x.dataset.x; if (a === 'copy' || a === 'copy2') copy(); if (a === 'embed') m.q('.embed').classList.toggle('hidden'); if (a === 'native') navigator.share({ title: v.title, url: inp.value }).catch(() => {}); });
    m.q('[data-x=start]').onchange = (e) => { inp.value = url(e.target.checked ? cur : 0); };
  }
  function shortcuts() {
    const rows = [['Play / pause', 'k'], ['Play / pause', 'Space'], ['Rewind 10 s', 'j'], ['Forward 10 s', 'l'], ['Rewind / forward 5 s', '← / →'], ['Volume up / down', '↑ / ↓'], ['Mute', 'm'], ['Full screen', 'f'], ['Theater mode', 't'], ['Miniplayer', 'i'], ['Subtitles/CC', 'c'], ['Seek to 0–90%', '0–9'], ['Speed up / down', 'Shift + > / <'], ['Next / previous video', 'Shift + N / P'], ['Frame step (paused)', ', / .'], ['Focus search', '/'], ['Shorts: next / previous', '↓ / ↑'], ['Shortcuts', '?']];
    modal('Keyboard shortcuts', `<div class="kbd-grid">${rows.map((r) => `<div><span>${r[0]}</span><span>${r[1].split(' ').map((k) => (k.length <= 6 && k !== '/' && k !== '+' ? `<kbd>${esc(k)}</kbd>` : esc(k))).join(' ')}</span></div>`).join('')}</div>`, { wide: true });
  }

  /* ---------- hover previews ---------- */
  let hovT = 0, hovEl = null; const pv = document.createElement('video'); pv.className = 'preview'; pv.muted = true; pv.playsInline = true; pv.preload = 'none';
  const pbar = document.createElement('span'); pbar.className = 'pbar';
  pv.addEventListener('timeupdate', () => { if (pv.duration) pbar.style.width = (pv.currentTime / pv.duration) * 100 + '%'; });
  function stopPreview() { clearTimeout(hovT); if (hovEl) { pv.pause(); pv.removeAttribute('src'); pv.load(); pv.remove(); pbar.remove(); hovEl = null; } }
  document.addEventListener('mouseover', (e) => {
    const th = e.target.closest('.card .thumb'); if (th === hovEl) return;
    if (!th) { if (hovEl && !hovEl.contains(e.target)) stopPreview(); return; }
    stopPreview();
    if (!WT.store.S.settings.hoverPreview || matchMedia('(hover: none)').matches) return;
    const v = WT.store.getVideo(th.dataset.vid); if (!v || !v.url) return;
    hovEl = th;
    hovT = setTimeout(() => {
      if (hovEl !== th) return;
      pv.src = v.url; pv.currentTime = 0;
      pv.addEventListener('loadedmetadata', function f() { pv.removeEventListener('loadedmetadata', f); pv.currentTime = v.start || Math.min(pv.duration * 0.12, 90); }, { once: true });
      th.appendChild(pv); th.appendChild(pbar); pbar.style.width = 0; pv.play().catch(() => {});
    }, 750);
  });
  window.addEventListener('hashchange', stopPreview);

  /* on-style empty state: big Sora headline with an italic accent word, one line of copy, optional actions */
  function empty(o) {
    return `<div class="empty ${o.compact ? 'compact' : ''}">${o.icon ? `<span class="hex empty-mark">${icon(o.icon)}</span>` : ''}${o.eyebrow ? `<div class="eyebrow empty-eyebrow">${esc(o.eyebrow)}</div>` : ''}<div class="display">${esc(o.title)}${o.em ? ` <em>${esc(o.em)}</em>` : ''}</div>${o.text ? `<p>${o.text}</p>` : ''}${o.actions ? `<div class="empty-actions">${o.actions}</div>` : ''}</div>`;
  }
  const uploadBtn = (label = 'Upload a video') => `<button class="btn solid lg" data-upload>${icon('upload')} ${esc(label)}</button>`;
  WT.ui = { empty, uploadBtn, menu, closeMenu, modal, confirmBox, prompt, requireAuth, signIn, newAccount, hex, chHex, accHex, card, rcard, hcard, scard, plcard, thumbHTML, metaLine, chLink, subBtn, videoMenu, toggleWL, saveModal, shareModal, shortcuts, stopPreview };
})(window.WT);
