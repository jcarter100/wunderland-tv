/* WUNDERLAND TV UI kit: event bus, toasts, menus, modals, cards, hover previews. */
(function (WT) {
  const { $, $$, esc, h, icon, fmtTime, fmtCount, ago, verified } = WT.u;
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
  function signIn(why, mode) {
    const signup = mode === 'signup';
    const m = modal(signup ? 'Create your WUNDERLAND Account' : 'Sign in with WUNDERLAND Account', `<p style="margin:0 0 16px;color:var(--ink-3)">${esc(why || (signup ? 'One account for WUNDERLAND TV and WUNDERLAND Music. Your TV channel is created automatically.' : 'Use the same account as music.wunderland.gg.'))}</p>
      <form class="auth-form" novalidate>
        ${signup ? `<label class="field"><span>Display name</span><input class="input" name="displayName" maxlength="50" autocomplete="nickname" required></label>
        <label class="field"><span>Username</span><input class="input" name="username" maxlength="30" placeholder="yourname" autocomplete="username" required><small class="muted">Also your channel handle. 3–30 letters, numbers, - or _.</small></label>` : ''}
        <label class="field"><span>${signup ? 'Email' : 'Email or username'}</span><input class="input" name="login" type="${signup ? 'email' : 'text'}" maxlength="200" autocomplete="${signup ? 'email' : 'username'}" required></label>
        <label class="field"><span>Password</span><input class="input" name="password" type="password" maxlength="200" autocomplete="${signup ? 'new-password' : 'current-password'}" required>${signup ? '<small class="muted">At least 8 characters.</small>' : ''}</label>
        <label class="field" data-mfa hidden><span>Two-step verification code</span><input class="input" name="code" inputmode="numeric" autocomplete="one-time-code" maxlength="12"></label>
        <p class="auth-err" role="alert" style="color:var(--ink);font-weight:600;min-height:1.2em;margin:4px 0 10px;font-size:13.5px"></p>
        <button class="btn solid" type="submit" style="width:100%">${signup ? 'Create account' : 'Sign in'}</button>
      </form>
      <button class="btn line" data-switch style="margin-top:12px;width:100%">${signup ? 'I already have a WUNDERLAND Account — sign in' : `${icon('plus')} Create a WUNDERLAND Account`}</button>
      <p class="muted" style="font-size:12.5px;margin:14px 0 0">Signing in here also signs you in on <a href="https://music.wunderland.gg" target="_blank" rel="noopener">music.wunderland.gg</a>. Your TV channel, videos and Snips stay on WUNDERLAND TV.</p>`);
    const f = m.q('.auth-form'), errEl = m.q('.auth-err'), btn = f.querySelector('[type=submit]');
    let challenge = null;
    if (signup) {
      const nameI = f.elements.displayName, userI = f.elements.username; let touched = false;
      userI.addEventListener('input', () => (touched = true));
      nameI.addEventListener('input', () => { if (!touched) userI.value = nameI.value.toLowerCase().replace(/[^a-z0-9_-]+/g, '').slice(0, 30); });
    }
    const done = () => { m.close(); const me = WT.store.me(); WT.toast(signup ? 'Welcome, ' + (me ? me.name : '') + '.' : 'Signed in as ' + (me ? me.name : '')); WT.emit('account'); };
    f.addEventListener('submit', async (e) => {
      e.preventDefault(); errEl.textContent = '';
      const d = Object.fromEntries(new FormData(f).entries());
      btn.disabled = true;
      try {
        if (challenge) { await WT.store.finishMfa(challenge, String(d.code || '').trim()); return done(); }
        if (signup) { await WT.store.signUp({ displayName: d.displayName, username: String(d.username || '').trim().toLowerCase(), email: d.login, password: d.password }); return done(); }
        const j = await WT.store.signIn(String(d.login || '').trim(), d.password);
        if (j && j.mfa) { challenge = j.challenge; m.q('[data-mfa]').hidden = false; f.elements.code.focus(); btn.textContent = 'Verify'; btn.disabled = false; errEl.textContent = 'Enter the code from your authenticator app.'; return; }
        done();
      } catch (x) { errEl.textContent = x.message; btn.disabled = false; }
    });
    m.q('[data-switch]').onclick = () => { m.close(); signIn(why, signup ? 'signin' : 'signup'); };
  }
  function newAccount(why) { signIn(why, 'signup'); }

  /* ---------- pieces ---------- */
  const TONES = ['', 'mid', 'dark'];
  function hex(mono, tone, size, extra = '') { return `<span class="hex ${tone || ''}" style="--s:${size || 36}px" ${extra}>${esc(mono || '?')}</span>`; }
  const img = (src, size) => `<span class="hex" style="--s:${size || 36}px"><img src="${esc(src)}" alt="" loading="lazy"></span>`;
  function chHex(ch, size) { if (!ch) return hex('?', '', size); if (ch.avatar) return img(ch.avatar, size); const tone = TONES[WT.u.hashStr(ch.id || '') % 3]; return hex(ch.mono, tone, size); }
  function accHex(acc, size) { if (!acc) return `<span class="hex" style="--s:${size || 32}px">${icon('user')}</span>`; if (acc.avatar) return img(acc.avatar, size); return hex(acc.mono, 'dark', size); }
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
    return `<a class="scard" href="#/snips/${esc(v.id)}" style="animation-delay:${Math.min(i, 10) * 30}ms"><div class="sthumb"><img loading="lazy" src="${esc(v.thumbV || v.thumb)}" alt=""><span class="views">${fmtCount(v.views)} views</span></div><h3>${esc(v.title)}</h3><p>${esc((WT.store.getChannel(v.ch) || {}).name || '')}</p></a>`;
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
        onAct: (a) => { if (a === 'unsub') { WT.store.toggleSub(id); WT.emit('subs', id); WT.toast('Subscription removed'); return; } WT.store.setBell(id, a); WT.emit('subs', id); WT.toast(a === 'all' ? "You'll get all notifications" : a === 'none' ? "You won't get notifications" : 'Personalized notifications'); } });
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
      <button data-act="ch">${icon('user')}<span>Go to channel</span></button>${WT.store.isAdmin() || (WT.store.me() && v.owner === WT.store.me().id) ? `<hr><button data-act="del">${icon('trash')}<span>${WT.store.me().id === v.owner ? 'Delete video' : 'Delete video (admin)'}</span></button>` : ''}`, {
      onAct: (a) => {
        if (a === 'wl') toggleWL(vid);
        if (a === 'pl') saveModal(vid);
        if (a === 'share') shareModal(v);
        if (a === 'ch') WT.go('#/channel/' + v.ch);
        if (a === 'hide') { if (!requireAuth('Sign in to tune your recommendations.')) return; WT.store.setHidden(vid, true); const c = anchor.closest('.card,.rcard,.hcard'); if (c) c.style.display = 'none'; WT.toast('Video removed from your feed', { label: 'Undo', fn: () => { WT.store.setHidden(vid, false); if (c) c.style.display = ''; } }); }
        if (a === 'del') confirmDelete(v);
      } });
  }
  function confirmDelete(v, after) {
    confirmBox('Delete video', `Permanently delete <b>${esc(v.title)}</b>? The video file, thumbnail, comments and likes are removed for everyone. This can’t be undone.`, 'Delete forever', async () => {
      try { await WT.store.deleteVideo(v.id); WT.toast('Video deleted'); if (after) after(); else if (/^#\/(watch|shorts)\//.test(location.hash)) WT.go('#/'); else WT.route(); } catch (e) { WT.toast(e.message); }
    });
  }
  function toggleWL(vid) {
    if (!requireAuth('Sign in to save videos to Watch later.')) return;
    const u = WT.store.U(); const on = !u.watchLater.includes(vid);
    WT.store.setWL(vid, on);
    if (!on) WT.toast('Removed from Watch later'); else WT.toast('Saved to Watch later', { label: 'Undo', fn: () => { WT.store.setWL(vid, false); WT.emit('lists'); } });
    WT.emit('lists');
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
      const p = u.playlists.find((x) => x.id === id);
      if (id === 'WL') WT.store.setWL(vid, c.checked); else WT.store.setPlaylistItem(id, vid, c.checked);
      WT.toast((c.checked ? 'Added to ' : 'Removed from ') + (id === 'WL' ? 'Watch later' : p.name)); WT.emit('lists');
    });
    m.body.addEventListener('click', (e) => {
      if (!e.target.closest('[data-newpl]')) return;
      const box = m.q('.newpl');
      box.innerHTML = `<label class="field"><span>Name</span><input class="input" maxlength="150" placeholder="Enter playlist title…"></label><label class="field"><span>Visibility</span><select class="select"><option value="private">Private</option><option value="unlisted">Unlisted</option><option value="public">Public</option></select></label><div style="display:flex;justify-content:flex-end"><button class="btn solid" data-create>Create</button></div>`;
      box.querySelector('input').focus();
      const create = async () => { const name = box.querySelector('input').value.trim(); if (!name) return; try { await WT.store.createPlaylist({ name, vis: box.querySelector('select').value, items: [vid] }); m.close(); WT.toast('Saved to ' + name); } catch (x) { WT.toast(x.message); } };
      box.querySelector('[data-create]').onclick = create; box.querySelector('input').onkeydown = (ev) => { if (ev.key === 'Enter') create(); };
    });
  }
  function shareModal(v, t) {
    const url = (tt) => WT.shareURL((v.short ? '#/snips/' : '#/watch/') + v.id + (tt ? '?t=' + Math.floor(tt) : ''));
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
    const rows = [['Play / pause', 'k'], ['Play / pause', 'Space'], ['Rewind 10 s', 'j'], ['Forward 10 s', 'l'], ['Rewind / forward 5 s', '← / →'], ['Volume up / down', '↑ / ↓'], ['Mute', 'm'], ['Full screen', 'f'], ['Theater mode', 't'], ['Miniplayer', 'i'], ['Subtitles/CC', 'c'], ['Seek to 0–90%', '0–9'], ['Speed up / down', 'Shift + > / <'], ['Next / previous video', 'Shift + N / P'], ['Frame step (paused)', ', / .'], ['Focus search', '/'], ['Snips: next / previous', '↓ / ↑'], ['Shortcuts', '?']];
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
  WT.ui = { empty, uploadBtn, menu, closeMenu, modal, confirmBox, prompt, requireAuth, signIn, newAccount, hex, chHex, accHex, card, rcard, hcard, scard, plcard, thumbHTML, metaLine, chLink, subBtn, videoMenu, confirmDelete, toggleWL, saveModal, shareModal, shortcuts, stopPreview };
})(window.WT);
