/* WUNDERLAND TV views, part 2: shorts, subscriptions, library, history, playlists. */
(function (WT) {
  const { esc, icon, fmtTime, fmtCount, ago, fmtDate, rng } = WT.u;
  const st = () => WT.store.S;
  const DAY = 86400000;
  const signedOut = (what) => `<div class="empty"><div class="display">Sign <em>in.</em></div><p>${what}</p><button class="btn solid lg" data-signin>${icon('user')} Sign in</button></div>`;
  document.addEventListener('click', (e) => { if (e.target.closest('[data-signin]')) WT.ui.signIn(); if (e.target.closest('[data-upload]')) WT.upload && WT.upload(); if (e.target.closest('[data-shortcuts]')) { e.preventDefault(); WT.ui.shortcuts(); } });

  /* ---------- SHORTS ---------- */
  /* For You: every public Snip ranked by real engagement (likes, comments, remixes, views) and freshness, unseen first,
     with a small daily shuffle so the order isn't frozen. Following: Snips from channels you subscribe to, newest first. */
  function snipFeed(kind) {
    const all = WT.store.allVideos({ feed: true }).filter((v) => v.short);
    const u = WT.store.U();
    if (kind === 'following') return u ? all.filter((v) => u.subs.includes(v.ch)).sort((a, b) => b.published - a.published) : [];
    const seen = new Set(u ? u.history.map((h) => h.id) : []);
    const remixes = {}; all.forEach((v) => { if (v.remixOf) remixes[v.remixOf] = (remixes[v.remixOf] || 0) + 1; });
    const r = rng('snips:' + new Date().toDateString());
    const score = (v) => { const hrs = Math.max(0, (Date.now() - v.published) / 3600000); const eng = 1 + v.views + 3 * v.likes - v.dislikes + 4 * (v.comments || 0) + 5 * (remixes[v.id] || 0); return (eng / Math.pow(hrs + 2, 1.2)) * (seen.has(v.id) ? 0.25 : 1) * (0.85 + 0.3 * r()); };
    return all.map((v) => ({ v, s: score(v) })).sort((a, b) => b.s - a.s).map((x) => x.v);
  }
  const tagLinks = (s) => esc(s).replace(/(^|\s)#([\p{L}\p{N}_]{1,40})/gu, (m, sp, tag) => `${sp}<a class="tag" href="#/hashtag/${encodeURIComponent(tag.toLowerCase())}">#${tag}</a>`);
  WT.tagLinks = tagLinks;
  const soundLine = (v) => { const rootId = v.remixOf || v.id; const root = WT.store.getVideo(rootId); const ch = root && WT.store.getChannel(root.ch);
    const label = root ? (root.sound || ('Original sound — ' + (ch ? ch.name : ''))) : 'Original sound (removed)';
    return root ? `<a class="snd" href="#/sound/${esc(rootId)}">${icon('note')} <span>${esc(label)}</span></a>` : `<span class="snd">${icon('note')} <span>${esc(label)}</span></span>`; };
  WT.views.snips = function (main, parts, q) { return WT.views.shorts(main, parts, q); };
  WT.views.shorts = function (main, parts, q) {
    document.body.classList.add('shorts-mode');
    const feed = q && q.get('feed') === 'following' ? 'following' : 'foryou';
    let list = snipFeed(feed);
    const tabsHTML = `<div class="snip-tabs" role="tablist"><a role="tab" href="#/snips?feed=following" class="${feed === 'following' ? 'on' : ''}">Following</a><a role="tab" href="#/snips" class="${feed === 'foryou' ? 'on' : ''}">For You</a></div>`;
    const startId = parts[1];
    if (startId && !WT.store.getVideo(startId) && !WT._fetchedShort) { // unlisted or brand-new Snip: ask the server once
      const at = location.hash; document.body.classList.remove('shorts-mode'); main.innerHTML = '<div class="page"></div>';
      WT.store.fetchVideo(startId).catch(() => null).then(() => { if (location.hash !== at) return; WT._fetchedShort = true; try { WT.route(); } finally { WT._fetchedShort = false; } });
      return;
    }
    if (startId) { const sv = WT.store.getVideo(startId); if (sv && WT.store.canSee(sv)) { list = [sv].concat(list.filter((x) => x.id !== startId)); } }
    if (!list.length && feed === 'following') { document.body.classList.remove('shorts-mode'); main.innerHTML = `<div class="page">${tabsHTML.replace('snip-tabs', 'snip-tabs static')}${WT.ui.empty({ icon: 'subs', eyebrow: 'Snips', title: 'Nothing from', em: 'your channels.', text: WT.store.me() ? 'Subscribe to channels and their new Snips show up here.' : 'Sign in and subscribe to channels to see their Snips here.', actions: '<a class="btn solid lg" href="#/snips">For You →</a>' })}${WT.footer()}</div>`; return; }
    if (!list.length) { document.body.classList.remove('shorts-mode'); main.innerHTML = `<div class="page">${WT.ui.empty({ icon: 'shorts', eyebrow: 'Snips', title: 'No Snips', em: 'yet.', text: 'Snips are vertical or square videos up to 90 seconds. Upload one and it starts the feed.', actions: WT.ui.uploadBtn('Upload a Snip') + '<a class="btn lg" href="#/">Back to home →</a>' })}${WT.footer()}</div>`; document.title = 'Snips — WUNDERLAND TV'; return; }
    const u = WT.store.U();
    const item = (v) => { const ch = WT.store.getChannel(v.ch); const liked = u && u.liked.includes(v.id), dis = u && u.disliked.includes(v.id); const nC = v.comments || 0;
      return `<section class="short" data-id="${esc(v.id)}"><div class="short-frame"><div class="poster" style="background-image:url('${esc(v.thumbV || v.thumb)}')"></div><video loop playsinline preload="none" data-src="${esc(v.url)}"></video>
        <div class="short-paused hidden"><span>${icon('play')}</span></div>
        <div class="short-top"><button class="icon-btn" data-s="pp" aria-label="Play/pause">${icon('pause')}</button><button class="icon-btn" data-s="mute" aria-label="Mute">${icon(st().settings.shortsMuted ? 'mute' : 'vol')}</button></div>
        <div class="short-info"><div class="who"><a href="#/channel/${esc(ch.id)}">${WT.ui.chHex(ch, 34)}</a><a href="#/channel/${esc(ch.id)}">${esc(ch.handle)}</a>${ch.own ? '' : `<button class="btn ${WT.store.isSubbed(ch.id) ? 'on' : ''}" data-s="sub">${WT.store.isSubbed(ch.id) ? 'Subscribed' : 'Subscribe'}</button>`}</div><h3>${tagLinks(v.title)}</h3>${v.desc ? `<p class="snip-desc">${tagLinks(v.desc.slice(0, 160))}</p>` : ''}${soundLine(v)}</div>
        <div class="short-prog"><i></i></div></div>
        <div class="short-rail"><button data-s="like" class="${liked ? 'on' : ''}"><span class="circ">${icon('like')}</span><span data-n="likes">${fmtCount(WT.store.getVideo(v.id).likes)}</span></button>
          <button data-s="dislike" class="${dis ? 'on' : ''}"><span class="circ">${icon('dislike')}</span>Dislike</button>
          <button data-s="comments"><span class="circ">${icon('comment')}</span>${fmtCount(nC)}</button>
          <button data-s="share"><span class="circ">${icon('share')}</span>Share</button>
          <button data-s="copy"><span class="circ">${icon('link')}</span>Copy link</button>
          <button data-s="remix" title="Make a Snip with this sound"><span class="circ">${icon('note')}</span>Use sound</button>
          <button data-s="save"><span class="circ">${icon('save')}</span>Save</button>
          <a href="#/channel/${esc(ch.id)}">${WT.ui.chHex(ch, 44)}</a></div></section>`; };
    main.innerHTML = tabsHTML + `<div class="shorts-page">${list.map(item).join('')}</div><div class="shorts-nav"><button class="btn icon" data-nav="-1" aria-label="Previous short">${icon('up')}</button><button class="btn icon" data-nav="1" aria-label="Next short">${icon('down')}</button></div>`;
    const page = main.querySelector('.shorts-page');
    let active = null; const counted = new Set(); let drawer = null;
    const vidOf = (sec) => sec.querySelector('video');
    function activate(sec) {
      if (active === sec) return;
      if (active) { const ov = vidOf(active); ov.pause(); }
      active = sec; const vEl = vidOf(sec);
      if (!vEl.src) vEl.src = vEl.dataset.src;
      vEl.muted = !!st().settings.shortsMuted;
      vEl.currentTime = 0;
      vEl.play().catch(() => { vEl.muted = true; st().settings.shortsMuted = true; sec.querySelector('[data-s=mute]').innerHTML = icon('mute'); vEl.play().catch(() => {}); });
      history.replaceState(null, '', '#/snips/' + sec.dataset.id);
      const nx = sec.nextElementSibling; if (nx) { const nv = vidOf(nx); if (!nv.src) { nv.preload = 'metadata'; nv.src = nv.dataset.src; } }
      if (drawer) openComments(sec.dataset.id);
    }
    const io = new IntersectionObserver((ents) => { ents.forEach((en) => { if (en.isIntersecting && en.intersectionRatio > 0.6) activate(en.target); }); }, { root: page, threshold: [0.6] });
    page.querySelectorAll('.short').forEach((s) => {
      io.observe(s);
      const vEl = vidOf(s); const bar = s.querySelector('.short-prog i');
      vEl.addEventListener('timeupdate', () => { if (vEl.duration) bar.style.width = (vEl.currentTime / vEl.duration) * 100 + '%'; });
      vEl.addEventListener('playing', () => { s.querySelector('.poster').style.opacity = 0; s.querySelector('.short-paused').classList.add('hidden'); s.querySelector('[data-s=pp]').innerHTML = icon('pause'); if (!counted.has(s.dataset.id)) { counted.add(s.dataset.id); WT.store.view(s.dataset.id); WT.store.addHistory(s.dataset.id, 0, vEl.duration); } });
      vEl.addEventListener('pause', () => { s.querySelector('.short-paused').classList.remove('hidden'); s.querySelector('[data-s=pp]').innerHTML = icon('play'); });
      vEl.addEventListener('click', () => (vEl.paused ? vEl.play() : vEl.pause()));
      s.querySelector('.short-prog').addEventListener('click', (e) => { const r2 = e.currentTarget.getBoundingClientRect(); if (vEl.duration) vEl.currentTime = ((e.clientX - r2.left) / r2.width) * vEl.duration; });
    });
    const step = (d) => { const secs = [...page.children]; const i = secs.indexOf(active); const n = secs[Math.max(0, Math.min(secs.length - 1, i + d))]; if (n) n.scrollIntoView({ behavior: 'smooth' }); };
    main.querySelector('.shorts-nav').addEventListener('click', (e) => { const b = e.target.closest('[data-nav]'); if (b) step(+b.dataset.nav); });
    function openComments(id) {
      if (drawer) drawer.remove();
      drawer = WT.u.h(`<div class="short-drawer"><div class="dh"><span>Comments</span><button class="icon-btn" aria-label="Close">${icon('close')}</button></div><div class="db"></div></div>`);
      document.body.appendChild(drawer);
      drawer.querySelector('.dh button').onclick = () => { drawer.remove(); drawer = null; };
      WT.comments.render(drawer.querySelector('.db'), id);
    }
    page.addEventListener('click', (e) => {
      const b = e.target.closest('[data-s]'); if (!b) return; const sec = b.closest('.short'); const id = sec.dataset.id; const vEl = vidOf(sec); const a = b.dataset.s;
      if (a === 'pp') { vEl.paused ? vEl.play() : vEl.pause(); }
      if (a === 'mute') { st().settings.shortsMuted = !st().settings.shortsMuted; WT.store.save(); page.querySelectorAll('video').forEach((x) => (x.muted = st().settings.shortsMuted)); page.querySelectorAll('[data-s=mute]').forEach((x) => (x.innerHTML = icon(st().settings.shortsMuted ? 'mute' : 'vol'))); }
      if (a === 'like' || a === 'dislike') { if (!WT.ui.requireAuth('Sign in to rate Snips.')) return; const res = WT.store.rate(id, a); sec.querySelector('[data-s=like]').classList.toggle('on', res === 'like'); sec.querySelector('[data-s=dislike]').classList.toggle('on', res === 'dislike'); sec.querySelector('[data-n=likes]').textContent = fmtCount(WT.store.getVideo(id).likes); }
      if (a === 'comments') { if (drawer) { drawer.remove(); drawer = null; } else openComments(id); }
      if (a === 'share') { const v = WT.store.getVideo(id); const url = WT.shareURL('#/snips/' + id); if (navigator.share) navigator.share({ title: v.title, url }).catch(() => {}); else WT.ui.shareModal(v, 0); }
      if (a === 'copy') { const url = WT.shareURL('#/snips/' + id); (navigator.clipboard ? navigator.clipboard.writeText(url) : Promise.reject()).then(() => WT.toast('Link copied'), () => WT.ui.shareModal(WT.store.getVideo(id), 0)); }
      if (a === 'remix') { vEl.pause(); WT.upload(null, { sound: id }); }
      if (a === 'save') WT.ui.saveModal(id);
      if (a === 'sub') { const v = WT.store.getVideo(id); if (!WT.ui.requireAuth('Sign in to subscribe.')) return; const on = WT.store.toggleSub(v.ch); page.querySelectorAll('.short').forEach((s2) => { const v2 = WT.store.getVideo(s2.dataset.id); const btn = s2.querySelector('[data-s=sub]'); if (btn && v2.ch === v.ch) { btn.classList.toggle('on', on); btn.textContent = on ? 'Subscribed' : 'Subscribe'; } }); WT.toast(on ? 'Subscribed' : 'Subscription removed'); }
    });
    WT.shortsKey = (e) => {
      if (e.key === 'ArrowDown' || e.key === 'j') { step(1); return true; }
      if (e.key === 'ArrowUp') { step(-1); return true; }
      if (active && (e.key === 'k' || e.key === ' ')) { const vEl = vidOf(active); vEl.paused ? vEl.play() : vEl.pause(); return true; }
      if (active && e.key === 'm') { active.querySelector('[data-s=mute]').click(); return true; }
      return false;
    };
    document.title = 'Snips — WUNDERLAND TV';
    return () => { io.disconnect(); page.querySelectorAll('video').forEach((x) => { x.pause(); x.removeAttribute('src'); x.load(); }); if (drawer) drawer.remove(); WT.shortsKey = null; document.body.classList.remove('shorts-mode'); };
  };

  /* ---------- SUBSCRIPTIONS ---------- */
  /* ---------- SOUND page: the original Snip and every Snip that uses its sound ---------- */
  WT.views.sound = function (main, parts) {
    const id = parts[1]; const root = WT.store.getVideo(id);
    if (!root) { main.innerHTML = `<div class="page">${WT.ui.empty({ icon: 'shorts', title: 'Sound not', em: 'found.', text: 'The original Snip may be private or deleted.', actions: '<a class="btn" href="#/snips">Snips →</a>' })}</div>`; return; }
    const ch = WT.store.getChannel(root.ch);
    const uses = WT.store.allVideos().filter((v) => v.short && v.remixOf === id).sort((a, b) => b.published - a.published);
    main.innerHTML = `<div class="page"><div class="eyebrow">${icon('note')} Sound</div><h1 class="page-title">${esc(root.sound || 'Original sound')}<em>.</em></h1>
      <p class="muted">By <a href="#/channel/${esc(root.ch)}">${esc(ch ? ch.name : '')}</a> · ${uses.length} Snip${uses.length === 1 ? '' : 's'} use this sound</p>
      <p><button class="btn solid" data-use>${icon('note')} Use this sound</button></p>
      <section class="shelf"><div class="shelf-head"><h2>Original</h2></div><div class="shorts-row">${WT.ui.scard(root, 0)}</div></section>
      ${uses.length ? `<section class="shelf"><div class="shelf-head"><h2>Snips with this sound</h2></div><div class="shorts-row">${uses.map((v, i) => WT.ui.scard(v, i)).join('')}</div></section>` : ''}${WT.footer()}</div>`;
    main.querySelector('[data-use]').onclick = () => WT.upload(null, { sound: id });
    document.title = (root.sound || 'Original sound') + ' — WUNDERLAND TV';
  };
  /* ---------- HASHTAG page ---------- */
  WT.views.hashtag = function (main, parts) {
    const tag = String(parts[1] || '').toLowerCase().replace(/^#/, '');
    const re = new RegExp('(^|\\s)#' + tag.replace(/[.*+?^${}()|[\]\\]/g, '\\$&') + '(?![\\p{L}\\p{N}_])', 'iu');
    const vids = WT.store.allVideos({ feed: true }).filter((v) => (v.tags || []).includes(tag) || re.test(v.title) || re.test(v.desc || '')).sort((a, b) => b.published - a.published);
    const snips = vids.filter((v) => v.short), longs = vids.filter((v) => !v.short);
    main.innerHTML = `<div class="page"><div class="eyebrow">Hashtag</div><h1 class="page-title">#${esc(tag)}<em>.</em></h1><p class="muted">${vids.length} public video${vids.length === 1 ? '' : 's'}</p>
      ${snips.length ? `<section class="shelf"><div class="shelf-head"><h2>${icon('shorts')} Snips</h2></div><div class="shorts-row">${snips.map((v, i) => WT.ui.scard(v, i)).join('')}</div></section>` : ''}
      ${longs.length ? `<section class="shelf"><div class="shelf-head"><h2>Videos</h2></div><div class="grid">${longs.map((v, i) => WT.ui.card(v, i)).join('')}</div></section>` : ''}
      ${vids.length ? '' : WT.ui.empty({ compact: true, icon: 'search', title: 'Nothing tagged', em: 'yet.', text: 'Add #' + esc(tag) + ' to a title or description and it appears here.' })}${WT.footer()}</div>`;
    document.title = '#' + tag + ' — WUNDERLAND TV';
  };

  WT.views.subscriptions = function (main, parts) {
    const u = WT.store.U();
    if (!u) { main.innerHTML = `<div class="page">${signedOut("Sign in to see the latest from the channels you follow.")}</div>`; return; }
    const chans = u.subs.map((id) => WT.store.getChannel(id)).filter(Boolean);
    if (parts[1] === 'manage') {
      main.innerHTML = `<div class="page"><h1 class="page-title">All <em>subscriptions.</em></h1><div class="manage-list">${chans.length ? chans.sort((a, b) => a.name.localeCompare(b.name)).map((c) => `<div class="mrow"><a href="#/channel/${esc(c.id)}">${WT.ui.chHex(c, 72)}</a><div class="t"><a href="#/channel/${esc(c.id)}"><b>${esc(c.name)}</b></a><small>${esc(c.handle)} · ${fmtCount(c.subs)} subscribers</small><div class="muted" style="font-size:12.5px;margin-top:4px">${esc(c.desc.split('\n')[0])}</div></div>${WT.ui.subBtn(c.id)}</div>`).join('') : '<p class="muted">No subscriptions yet.</p>'}</div></div>`;
      const onSubs = () => WT.route(); WT.on('subs', onSubs); return () => WT.off('subs', onSubs);
    }
    const vids = WT.store.allVideos({ feed: true }).filter((v) => u.subs.includes(v.ch)).sort((a, b) => b.published - a.published);
    const longs = vids.filter((v) => !v.short), shorts = vids.filter((v) => v.short);
    let html = `<div class="hero-band"><div><h1>Your <em>subscriptions.</em></h1><p>The latest, in the order it happened.</p></div><a class="btn line" href="#/subscriptions/manage">Manage →</a></div>`;
    if (!chans.length) html += `<div class="empty"><div class="display">Follow <em>something.</em></div><p>Subscribe to channels and their newest videos will appear here.</p><a class="btn solid" href="#/">Explore →</a></div>`;
    else {
      html += `<div class="subs-strip">${chans.map((c) => `<a href="#/channel/${esc(c.id)}">${WT.ui.chHex(c, 64)}<span>${esc(c.name)}</span></a>`).join('')}</div>`;
      if (!vids.length) html += WT.ui.empty({ compact: true, icon: 'subs', title: 'Nothing new', em: 'yet.', text: `The ${chans.length === 1 ? 'channel' : chans.length + ' channels'} you follow ${chans.length === 1 ? 'hasn’t' : 'haven’t'} published anything yet. New videos will land here in the order they happen.`, actions: '<a class="btn" href="#/subscriptions/manage">Manage subscriptions →</a>' });
      if (shorts.length) html += `<section class="shelf" style="margin-top:0"><div class="shelf-head"><h2>${icon('shorts')} Snips</h2></div><div class="shorts-row">${shorts.slice(0, 6).map((v, i) => WT.ui.scard(v, i)).join('')}</div></section>`;
      const groups = [['Today', 1], ['This week', 7], ['This month', 30], ['Older', 1e9]]; let prev = 0;
      for (const [label, days] of groups) { const g = longs.filter((v) => { const d = (Date.now() - v.published) / DAY; return d >= prev && d < days; }); prev = days; if (g.length) html += `<div class="shelf-head" style="margin-top:12px"><h2>${label}</h2></div><div class="grid" style="margin-bottom:40px">${g.map((v, i) => WT.ui.card(v, i)).join('')}</div>`; }
    }
    main.innerHTML = `<div class="page">${html}${WT.footer()}</div>`;
    document.title = 'Subscriptions — WUNDERLAND TV';
  };

  /* ---------- LIBRARY (You) ---------- */
  WT.views.library = function (main) {
    const acc = WT.store.me(), u = WT.store.U();
    if (!u) { main.innerHTML = `<div class="page">${signedOut('Sign in to see your history, playlists and saved videos.')}</div>`; return; }
    const V = (ids) => ids.map((id) => WT.store.getVideo(id)).filter((v) => v && WT.store.canSee(v));
    const hist = V(u.history.map((x) => x.id)).filter((v) => !v.short).slice(0, 8);
    const wl = V(u.watchLater).slice(0, 8); const ll = V(u.liked).filter((v) => !v.short).slice(0, 8);
    const pls = [WT.store.getPlaylist('WL'), WT.store.getPlaylist('LL')].concat(u.playlists.map((p) => WT.store.getPlaylist(p.id))).concat(u.savedPlaylists.map((id) => WT.store.getPlaylist(id)).filter(Boolean));
    const sec = (title, href, items, emptyText) => `<section class="lib-sec"><div class="shelf-head"><h2>${title}</h2>${href ? `<a class="btn line sm" href="${href}">View all →</a>` : ''}</div>${items.length ? `<div class="row-grid">${items.map((v, i) => WT.ui.card(v, i)).join('')}</div>` : `<p class="muted">${emptyText}</p>`}</section>`;
    main.innerHTML = `<div class="page"><div class="lib-head">${WT.ui.accHex(acc, 110)}<div><h1>${esc(acc.name)}</h1><small>${esc(acc.handle)} · <a href="#/channel/${esc(acc.ch)}" style="text-decoration:underline">View channel</a></small><div style="margin-top:12px;display:flex;gap:8px;flex-wrap:wrap"><a class="btn sm" href="#/studio">${icon('studio')} Studio</a><a class="btn sm" href="#/settings">${icon('gear')} Settings</a></div></div></div>
      ${sec(icon('history') + ' History', '#/history', hist, 'Videos you watch will be listed here.')}
      <section class="lib-sec"><div class="shelf-head"><h2>${icon('playlist')} Playlists</h2><a class="btn line sm" href="#/playlists">View all →</a></div><div class="row-grid">${pls.map(WT.ui.plcard).join('')}</div></section>
      ${sec(icon('clock') + ' Watch later', '#/playlist/WL', wl, 'Save videos to watch later. Your list shows up right here.')}
      ${sec(icon('like') + ' Liked videos', '#/playlist/LL', ll, 'Videos you like appear here.')}${WT.footer()}</div>`;
    document.title = 'You — WUNDERLAND TV';
  };

  /* ---------- HISTORY ---------- */
  WT.views.history = function (main) {
    const u = WT.store.U();
    if (!u) { main.innerHTML = `<div class="page">${signedOut('Watch history isn’t viewable when signed out.')}</div>`; return; }
    let filter = '';
    main.innerHTML = `<div class="page"><h1 class="page-title">Watch <em>history.</em></h1><div class="history"><div class="h-list"></div>
      <aside class="h-side"><label class="search-line">${icon('search')}<input placeholder="Search watch history"></label>
        <button class="opt" data-h="clear">${icon('trash')} Clear all watch history</button>
        <button class="opt" data-h="pause"></button>
        <button class="opt" data-h="searches">${icon('close')} Clear search history</button>
        <p class="muted" style="font-size:12px;padding:8px;margin:0">History is private to your account. Resume positions are kept for each video.</p></aside></div></div>`;
    const listEl = main.querySelector('.h-list'); const pauseBtn = main.querySelector('[data-h=pause]');
    const paint = () => {
      pauseBtn.innerHTML = u.historyPaused ? `${icon('play')} Turn on watch history` : `${icon('pause')} Pause watch history`;
      const items = u.history.map((x) => ({ x, v: WT.store.getVideo(x.id) })).filter((o) => o.v && WT.store.canSee(o.v) && (!filter || (o.v.title + ' ' + (WT.store.getChannel(o.v.ch) || {}).name).toLowerCase().includes(filter)));
      if (!items.length) { listEl.innerHTML = filter ? WT.ui.empty({ compact: true, icon: 'search', title: 'No', em: 'matches.', text: 'Nothing in your watch history matches that search.' }) : WT.ui.empty({ compact: true, icon: 'history', title: u.historyPaused ? 'History is' : 'Nothing watched', em: u.historyPaused ? 'paused.' : 'yet.', text: u.historyPaused ? 'Videos you watch won’t be recorded until you turn watch history back on.' : 'Videos you watch are listed here, newest first, with your resume position.', actions: '<a class="btn" href="#/">Browse home →</a>' }); return; }
      let html = '', last = '';
      const dayLabel = (t) => { const d = new Date(t), n = new Date(); const diff = Math.floor((new Date(n.toDateString()) - new Date(d.toDateString())) / DAY); return diff === 0 ? 'Today' : diff === 1 ? 'Yesterday' : diff < 7 ? d.toLocaleDateString('en-US', { weekday: 'long' }) : fmtDate(t); };
      items.forEach(({ x, v }) => { const l = dayLabel(x.t); if (l !== last) { html += `<h3 class="day">${l}</h3>`; last = l; } html += WT.ui.hcard(v, { remove: true }); });
      listEl.innerHTML = html;
    };
    listEl.addEventListener('click', (e) => { const b = e.target.closest('[data-rmhist]'); if (!b) return; const removed = WT.store.removeHistory(b.dataset.rmhist); paint(); WT.toast('Removed from watch history', { label: 'Undo', fn: () => { WT.store.restoreHistory(removed); paint(); } }); });
    main.querySelector('.search-line input').addEventListener('input', (e) => { filter = e.target.value.trim().toLowerCase(); paint(); });
    main.querySelector('.h-side').addEventListener('click', (e) => {
      const b = e.target.closest('[data-h]'); if (!b) return;
      if (b.dataset.h === 'clear') WT.ui.confirmBox('Clear watch history?', 'Your watch history and resume positions will be cleared from your account.', 'Clear watch history', () => { WT.store.clearHistory(); paint(); WT.toast('Watch history cleared'); });
      if (b.dataset.h === 'pause') { WT.store.setHistoryPaused(!u.historyPaused); paint(); WT.toast(WT.store.U().historyPaused ? 'Watch history paused' : 'Watch history on'); }
      if (b.dataset.h === 'searches') { WT.store.clearSearches(); WT.toast('Search history cleared'); }
    });
    paint();
    document.title = 'History — WUNDERLAND TV';
  };

  /* ---------- PLAYLISTS ---------- */
  WT.views.playlists = function (main) {
    const u = WT.store.U();
    if (!u) { main.innerHTML = `<div class="page">${signedOut('Sign in to create and manage playlists.')}</div>`; return; }
    const pls = [WT.store.getPlaylist('WL'), WT.store.getPlaylist('LL')].concat(u.playlists.map((p) => WT.store.getPlaylist(p.id))).concat(u.savedPlaylists.map((id) => WT.store.getPlaylist(id)).filter(Boolean));
    main.innerHTML = `<div class="page"><div class="hero-band"><div><h1>Play<em>lists.</em></h1><p>Curate the record.</p></div><button class="btn solid" data-new>${icon('plus')} New playlist</button></div><div class="row-grid">${pls.map(WT.ui.plcard).join('')}</div>${WT.footer()}</div>`;
    main.querySelector('[data-new]').onclick = () => newPlaylist();
    document.title = 'Playlists — WUNDERLAND TV';
  };
  function newPlaylist(then) {
    WT.ui.prompt('New playlist', 'Title', '', 'Create', (name, m) => {
      const vis = m.q('select').value;
      WT.store.createPlaylist({ name, vis }).then((p) => { WT.toast('Playlist created'); WT.go('#/playlist/' + p.id); then && then(p); }, (e) => WT.toast(e.message));
    }, { extra: '<label class="field"><span>Visibility</span><select class="select"><option value="private">Private</option><option value="unlisted">Unlisted</option><option value="public">Public</option></select></label>' });
  }
  WT.newPlaylist = newPlaylist;

  WT.views.playlist = function (main, parts) {
    const id = parts[1]; let pl = WT.store.getPlaylist(id);
    if (!pl && id && id !== 'WL' && id !== 'LL' && !WT._fetchedPl) { // shared or unlisted playlist that isn't in the cache yet
      main.innerHTML = '<div class="page"></div>'; const at = location.hash;
      WT.store.fetchPlaylist(id).catch(() => null).then(() => { if (location.hash !== at) return; WT._fetchedPl = true; try { WT.route(); } finally { WT._fetchedPl = false; } });
      return;
    }
    if (!pl) { main.innerHTML = `<div class="page">${WT.store.me() ? `<div class="empty"><div class="display">Playlist <em>unavailable.</em></div><p>It may be private or deleted.</p><a class="btn" href="#/playlists">Your playlists →</a></div>` : signedOut('Sign in to view this playlist.')}</div>`; return; }
    const u = WT.store.U();
    const items = () => pl.items.filter((x) => { const v = WT.store.getVideo(x); return v && WT.store.canSee(v); });
    const paint = () => {
      const its = items(); const vids = its.map((x) => WT.store.getVideo(x));
      const total = vids.reduce((a, v) => a + (v.duration || 0), 0);
      const first = vids[0];
      const owner = pl.channel ? `<a href="#/channel/${esc(pl.channel.id)}">${esc(pl.channel.name)}</a>` : pl.owner ? esc(pl.owner.name) : '';
      const saved = u && u.savedPlaylists.includes(pl.id);
      main.innerHTML = `<div class="page"><div class="plpage"><aside class="plhero"><div class="cover">${first ? `<img src="${esc(first.thumb)}" alt="">` : ''}</div>
        <h1>${esc(pl.name)}</h1><div class="meta"><b style="color:var(--ink)">${owner}</b></div>
        <div class="meta">${its.length} videos · ${fmtTime(total)} total${pl.updated ? ' · Updated ' + ago(pl.updated) : ''}</div>
        <div class="meta">${icon(pl.vis === 'public' ? 'globe' : pl.vis === 'unlisted' ? 'link' : 'lock')} ${esc((pl.vis || 'private').replace(/^./, (c) => c.toUpperCase()))}</div>
        ${pl.desc ? `<div class="pdesc">${esc(pl.desc)}</div>` : ''}
        <div class="row"><button class="btn solid" data-p="play" ${its.length ? '' : 'disabled'}>${icon('play')} Play all</button><button class="btn" data-p="shuffle" ${its.length ? '' : 'disabled'}>${icon('shuffle')} Shuffle</button></div>
        <div class="editrow">${pl.mine ? `<button class="btn line sm" data-p="edit">${icon('edit')} Edit</button><button class="btn line sm" data-p="delete">${icon('trash')} Delete</button>` : ''}${pl.readonly && u ? `<button class="btn line sm" data-p="savepl">${icon(saved ? 'check' : 'plus')} ${saved ? 'Saved' : 'Save playlist'}</button>` : ''}${!pl.system ? `<button class="btn line sm" data-p="share">${icon('share')} Share</button>` : ''}${id === 'WL' && its.length ? `<button class="btn line sm" data-p="clearwatched">Remove watched</button>` : ''}</div>
        ${WT.v3 ? WT.v3.playlistCollab(pl) : ''}</aside>
        <div class="pl-items">${its.length ? vids.map((v, i) => `<div class="pl-it" data-id="${esc(v.id)}" draggable="${pl.reorder ? 'true' : 'false'}"><span class="grip">${pl.reorder ? icon('grip') : ''}</span><span class="n">${i + 1}</span>${WT.ui.thumbHTML(v, { hint: false, q: '?list=' + id })}<div><a href="#/watch/${esc(v.id)}?list=${esc(id)}"><h3>${esc(v.title)}</h3></a><p>${esc((WT.store.getChannel(v.ch) || {}).name || '')} · ${WT.ui.metaLine(v)}</p></div>
          <div class="acts">${pl.reorder ? `<button class="icon-btn sm" data-mv="-1" aria-label="Move up">${icon('chevu')}</button><button class="icon-btn sm" data-mv="1" aria-label="Move down">${icon('chevd')}</button>` : ''}${!pl.readonly ? `<button class="icon-btn sm" data-rm aria-label="Remove">${icon('trash')}</button>` : ''}</div></div>`).join('') : WT.ui.empty({ compact: true, icon: id === 'WL' ? 'clock' : id === 'LL' ? 'like' : 'playlist', title: id === 'WL' ? 'Nothing saved' : id === 'LL' ? 'No liked videos' : 'No videos', em: 'yet.', text: id === 'WL' ? 'Use “Save to Watch later” on any video and it will wait for you here.' : id === 'LL' ? 'Videos you like are collected here automatically.' : 'Add videos with the Save button on any video.', actions: '<a class="btn" href="#/">Browse home →</a>' })}</div></div></div>`;
    };
    const arr = () => pl.items.slice();
    const reload = () => { pl = WT.store.getPlaylist(id) || pl; };
    const setItem = (vid, on, index) => { if (id === 'WL') WT.store.setWL(vid, on, index); else if (id === 'LL') WT.store.rate(vid, 'like'); else WT.store.setPlaylistItem(id, vid, on, index); reload(); WT.emit('lists'); };
    const reorder = (A) => { WT.store.reorderPlaylist(id, A); reload(); };
    main.addEventListener('click', (e) => {
      const b = e.target.closest('[data-p]');
      if (b) {
        const a = b.dataset.p; const its = items();
        if (a === 'play') WT.go('#/watch/' + its[0] + '?list=' + id);
        if (a === 'shuffle') { WT._plState = null; const r = its[Math.floor(Math.random() * its.length)]; WT.go('#/watch/' + r + '?list=' + id + '&shuffle=1'); }
        if (a === 'delete') WT.ui.confirmBox('Delete playlist', `Delete <b>${esc(pl.name)}</b>? This can't be undone.`, 'Delete', () => WT.store.deletePlaylist(id).then(() => { WT.toast('Playlist deleted'); WT.go('#/playlists'); }, (e) => WT.toast(e.message)));
        if (a === 'edit') {
          const m = WT.ui.modal('Edit playlist', `<label class="field"><span>Title</span><input class="input" data-n maxlength="150" value="${esc(pl.name)}"></label><label class="field"><span>Description</span><textarea class="textarea" data-d maxlength="5000">${esc(pl.desc || '')}</textarea></label><label class="field"><span>Visibility</span><select class="select" data-v>${['private', 'unlisted', 'public'].map((x) => `<option value="${x}" ${pl.vis === x ? 'selected' : ''}>${x[0].toUpperCase() + x.slice(1)}</option>`).join('')}</select></label>`, { foot: '<button class="btn ghost" data-close>Cancel</button><button class="btn solid" data-ok>Save</button>' });
          m.q('[data-ok]').onclick = () => { const n = m.q('[data-n]').value.trim(); if (!n) return; WT.store.updatePlaylist(id, { name: n, desc: m.q('[data-d]').value.trim(), vis: m.q('[data-v]').value }).then(() => { m.close(); reload(); paint(); WT.toast('Playlist updated'); document.title = pl.name + ' — WUNDERLAND TV'; }, (x) => WT.toast(x.message)); };
        }
        if (a === 'savepl') { const was = u.savedPlaylists.includes(id); WT.store.savePlaylist(id, !was); paint(); WT.toast(was ? 'Removed from library' : 'Playlist saved to library'); }
        if (a === 'share') { const url = WT.shareURL('#/playlist/' + id); navigator.clipboard && navigator.clipboard.writeText(url).catch(() => {}); WT.toast('Playlist link copied'); }
        if (a === 'clearwatched') { WT.store.reorderWL(WT.store.U().watchLater.filter((x) => WT.store.progressOf(x) < 0.9)); reload(); paint(); WT.emit('lists'); WT.toast('Removed watched videos'); }
        return;
      }
      const row = e.target.closest('.pl-it'); if (!row) return; const vid = row.dataset.id; const A = arr();
      if (e.target.closest('[data-rm]')) { const i = A.indexOf(vid); setItem(vid, false); paint(); WT.toast('Removed from ' + pl.name, { label: 'Undo', fn: () => { setItem(vid, true, i); paint(); } }); }
      const mv = e.target.closest('[data-mv]'); if (mv) { const i = A.indexOf(vid), j = i + +mv.dataset.mv; if (j < 0 || j >= A.length) return; [A[i], A[j]] = [A[j], A[i]]; reorder(A); paint(); }
    });
    let dragId = null;
    main.addEventListener('dragstart', (e) => { const r = e.target.closest('.pl-it'); if (!r) return; dragId = r.dataset.id; r.classList.add('dragging'); e.dataTransfer.effectAllowed = 'move'; e.dataTransfer.setData('text/plain', dragId); });
    main.addEventListener('dragend', () => { dragId = null; main.querySelectorAll('.pl-it').forEach((r) => r.classList.remove('dragging', 'over')); });
    main.addEventListener('dragover', (e) => { const r = e.target.closest('.pl-it'); if (!r || !dragId) return; e.preventDefault(); main.querySelectorAll('.pl-it.over').forEach((x) => x.classList.remove('over')); r.classList.add('over'); });
    main.addEventListener('drop', (e) => { const r = e.target.closest('.pl-it'); if (!r || !dragId) return; e.preventDefault(); const A = arr(); const from = A.indexOf(dragId); A.splice(from, 1); const to = A.indexOf(r.dataset.id); A.splice(to, 0, dragId); reorder(A); paint(); WT.toast('Playlist order saved'); });
    paint();
    document.title = pl.name + ' — WUNDERLAND TV';
  };
})(window.WT);
