/* WUNDERLAND TV views, part 1: home, watch, search results, channel. */
(function (WT) {
  const { esc, icon, fmtTime, fmtCount, fmtFull, ago, fmtDate, linkify, parseChapters, rng, verified } = WT.u;
  const st = () => WT.store.S;
  WT.views = WT.views || {};
  const DAY = 86400000;

  function feedOrder(list, salt) {
    const r = rng('feed:' + salt + ':' + new Date().toDateString());
    return list.map((v) => ({ v, s: r() * 2 + Math.max(0, 1.5 - (Date.now() - v.published) / (30 * DAY)) + Math.log10(v.views + 10) * 0.15 })).sort((a, b) => b.s - a.s).map((x) => x.v);
  }
  WT.recommend = function (v, n = 20, filter = 'all') {
    const u = WT.store.U(); const r = rng('rec:' + v.id);
    let list = WT.store.allVideos({ feed: true }).filter((x) => x.id !== v.id && !x.short);
    if (filter === 'channel') list = list.filter((x) => x.ch === v.ch);
    if (filter === 'related') list = list.filter((x) => x.cat === v.cat || x.tags.some((t) => v.tags.includes(t)));
    const watched = new Set(u ? u.history.map((x) => x.id) : []);
    return list.map((x) => ({ x, s: (x.ch === v.ch ? 3 : 0) + (x.cat === v.cat ? 2 : 0) + x.tags.filter((t) => v.tags.includes(t)).length + r() * 2.5 - (watched.has(x.id) ? 1.5 : 0) })).sort((a, b) => b.s - a.s).slice(0, n).map((y) => y.x);
  };
  WT.bannerHTML = function (ch) {
    const b = ch.banner % 8; const dark = [2, 5, 6].includes(b);
    const styles = [
      'background: repeating-radial-gradient(circle at 70% 120%, #f4f4f1 0 18px, #dcdcd8 19px 20px), linear-gradient(145deg,#fefefc,#d6d6d2)',
      'background: repeating-linear-gradient(135deg, #efefec 0 22px, #e2e2de 22px 23px), linear-gradient(90deg,#fdfdfb,#d9d9d5)',
      'background: repeating-radial-gradient(circle at 30% 50%, #2a2a2a 0 14px, #1a1a1a 15px 16px)',
      'background: linear-gradient(0deg, rgba(0,0,0,.06) 1px, transparent 1px) 0 0/40px 40px, linear-gradient(90deg, rgba(0,0,0,.06) 1px, transparent 1px) 0 0/40px 40px, linear-gradient(160deg,#fcfcfa,#dadad6)',
      'background: conic-gradient(from 200deg at 80% 50%, #fdfdfb, #c9c9c5, #f1f1ee, #bdbdb9, #fdfdfb)',
      'background: repeating-linear-gradient(90deg, #161616 0 2px, #222 2px 60px), linear-gradient(#1c1c1c,#0e0e0e)',
      'background: radial-gradient(circle at 50% 140%, #555 0, #2b2b2b 30%, #111 60%), repeating-radial-gradient(circle at 50% 140%, transparent 0 30px, rgba(255,255,255,.05) 31px 32px)',
      'background: linear-gradient(115deg, #fefefc 0 40%, #e4e4e0 40% 60%, #cfcfcb 60% 100%)',
    ];
    if (ch.bannerImg) return `<div class="bn" style="background:#cfcfcc url('${esc(ch.bannerImg)}') center/cover no-repeat"></div>`;
    return `<div class="bn" style="${styles[b]}"></div><div class="bn-word ${dark ? 'light' : ''}">${esc(ch.name)}</div>`;
  };

  /* ---------- HOME ---------- */
  WT.views.home = function (main, parts, q) {
    const cat = q.get('c') || 'All';
    const vids = WT.store.allVideos({ feed: true });
    const cats = ['All'].concat([...new Set(vids.filter((v) => !v.short).map((v) => v.cat))]).concat(['Recently uploaded', 'Watched', 'New to you']);
    const u = WT.store.U(); const watched = new Set(u ? u.history.map((h) => h.id) : []);
    let list = vids.filter((v) => !v.short);
    if (cat === 'Recently uploaded') list = list.filter((v) => Date.now() - v.published < 14 * DAY).sort((a, b) => b.published - a.published);
    else if (cat === 'Watched') list = list.filter((v) => watched.has(v.id));
    else if (cat === 'New to you') list = feedOrder(list.filter((v) => !watched.has(v.id)), 'new');
    else if (cat !== 'All') list = feedOrder(list.filter((v) => v.cat === cat), cat);
    else list = feedOrder(list, 'all');
    if (WT.discover) list = list.filter((v) => !WT.discover.isScheduled(v));
    const shorts = feedOrder(vids.filter((v) => v.short), 'shorts');
    const tick = WT.store.allChannels().map((c) => c.name).concat(['Now open for uploads', 'Precision playback', 'Your films, your channel', 'Where stories become systems']);
    let html = st().settings.ticker ? `<div class="ticker" aria-hidden="true"><div class="ticker-track">${tick.concat(tick).map((t) => `<span>${esc(t)}</span>`).join('')}</div></div>` : '';
    if (vids.length) html += `<div class="chips-wrap"><div class="chips">${cats.map((c) => `<button class="chip ${c === cat ? 'on' : ''}" data-cat="${esc(c)}">${esc(c)}</button>`).join('')}</div></div>`;
    const personal = cat === 'All' && WT.feed ? WT.feed.homeHTML() : '';
    if (personal) html += personal;
    const shortsShelf = () => `<section class="shelf"><div class="shelf-head"><h2>${icon('shorts')} Snips</h2><a class="btn line sm" href="#/snips">View all →</a></div><div class="shorts-row">${shorts.slice(0, 6).map((v, i) => WT.ui.scard(v, i)).join('')}</div></section>`;
    if (!vids.length) {
      const chans = WT.store.allChannels();
      html += WT.ui.empty({ icon: 'play', eyebrow: 'WUNDERLAND TV', title: 'No videos', em: 'yet.', text: 'Nothing has been published here so far. Upload the first film: it goes live for everyone and shows up on your channel, in the feed and in search.', actions: WT.ui.uploadBtn() + (WT.store.me() ? `<a class="btn lg" href="#/channel/${esc(WT.store.me().ch)}">${icon('user')} Your channel</a>` : '') });
      html += `<section class="lib-sec home-channels"><div class="shelf-head"><h2>Channels</h2></div><div class="subs-strip">${chans.map((c) => `<a href="#/channel/${esc(c.id)}">${WT.ui.chHex(c, 64)}<span>${esc(c.name)}</span></a>`).join('')}</div></section>`;
    } else if (!list.length && cat === 'All' && shorts.length) html += shortsShelf();
    else if (!list.length) html += WT.ui.empty({ compact: true, title: 'Nothing', em: 'here.', text: cat === 'Watched' ? 'Videos you watch will appear here.' : cat === 'Recently uploaded' ? 'Nothing was uploaded in the last two weeks.' : 'No videos match this filter.', actions: '<a class="btn" href="#/">Back to all →</a>' });
    else {
      const cards = list.map((v, i) => WT.ui.card(v, i));
      if (cat === 'All' && shorts.length) cards.splice(Math.min(8, cards.length), 0, shortsShelf());
      html += `<div class="grid">${cards.join('')}</div>`;
    }
    html += footer();
    main.innerHTML = `<div class="page">${html}</div>`;
    const chipsEl = main.querySelector('.chips'); if (chipsEl) chipsEl.addEventListener('click', (e) => { const c = e.target.closest('[data-cat]'); if (c) WT.go(c.dataset.cat === 'All' ? '#/' : '#/home?c=' + encodeURIComponent(c.dataset.cat)); });
    const on = main.querySelector('.chip.on'); if (on) on.scrollIntoView({ inline: 'center', block: 'nearest' });
  };
  function footer() {
    return `<footer class="foot"><div><b>WUNDERLAND TV</b> · <a href="#/changelog">${esc((WT.logic && WT.logic.VERSION) || '3.0.0')}</a><br>The Wunderland video platform.</div><div>Every video here is uploaded by a member of the community. Create a channel to publish, comment and subscribe.</div><div><a href="#/settings">Settings</a> · <a href="#/downloads">Downloads</a> · <a href="#" data-shortcuts>Shortcuts</a></div></footer>`;
  }
  WT.footer = footer;

  /* ---------- WATCH ---------- */
  WT.views.watch = function (main, parts, q) {
    const id = parts[1]; const v = WT.store.getVideo(id);
    if (!v && id && !WT._fetchedVideo) { // not in the feed (unlisted, or newer than the cache): ask the server once
      main.innerHTML = '<div class="page"></div>';
      const at = location.hash;
      WT.store.fetchVideo(id).catch(() => null).then(() => { if (location.hash !== at) return; WT._fetchedVideo = true; try { WT.route(); } finally { WT._fetchedVideo = false; } });
      return;
    }
    if (!v || !WT.store.canSee(v)) { main.innerHTML = `<div class="page"><div class="empty"><div class="display">Video <em>unavailable.</em></div><p>This video is private, was deleted, or never existed.</p><a class="btn" href="#/">Return home →</a></div></div>`; return; }
    if (v.short && !q.get('list')) { history.replaceState(null, '', '#/snips/' + id); return WT.route(); }
    document.body.classList.add('watch-page');
    const listId = q.get('list'); const pl = listId ? WT.store.getPlaylist(listId) : null;
    const shuffle = q.get('shuffle') === '1';
    const plState = WT._plState = WT._plState && WT._plState.id === listId ? WT._plState : { id: listId, loop: false, shuffle, order: null };
    if (pl && shuffle && !plState.order) plState.order = pl.items.slice().sort(() => Math.random() - 0.5);
    const ch = WT.store.getChannel(v.ch);
    let sideFilter = 'all';
    main.innerHTML = `<div class="watch ${st().settings.theater ? 'theater' : ''}"><div class="player-slot"></div>
      <div class="w-info"><h1 class="w-title">${esc(v.title)}</h1>
        <div class="w-row"><div class="w-owner"></div><div class="w-actions"></div></div>
        <div class="desc"></div><section class="comments"></section></div>
      <aside class="w-side"></aside></div>`;
    const P = WT.player;
    const locked = (WT.v3 && WT.v3.lockOf(v)) || (WT.discover && WT.discover.gate(v));
    if (locked === 'members') {
      if (P.current) P.stop();
      main.querySelector('.player-slot').innerHTML = `<div class="gate" data-testid="club-gate"><div class="eyebrow">Fan club</div><h2>Members only</h2><p><a class="btn solid" href="#/club/${esc(v.ch)}">Join the club</a></p></div>`;
    } else if (locked) {
      if (P.current) P.stop();
      main.querySelector('.player-slot').innerHTML = WT.v3.gateHTML(v);
      const unlock = main.querySelector('[data-unlock]');
      if (unlock) unlock.onclick = () => {
        const done = (r) => { if (!r || !r.ok) { WT.toast((r && r.error) || 'Could not unlock'); if (r && r.price != null) WT.route(); } else { WT.toast('Unlocked'); WT.route(); } };
        const r = WT.v3.unlock(v);
        if (r && r.then) r.then(done, (e) => WT.toast(e.message)); else done(r);
      };
    } else {
      P.mount(main.querySelector('.player-slot'));
      P.load(v, { t: q.get('t') != null ? +q.get('t') : undefined });
    }
    P.setTheaterIcon(!!st().settings.theater);
    P.setListMode(!!pl);
    P.onTheater = () => { st().settings.theater = !st().settings.theater; WT.store.save(); main.querySelector('.watch').classList.toggle('theater', st().settings.theater); P.setTheaterIcon(st().settings.theater); };
    const order = () => (pl ? (plState.order || pl.items).filter((x) => WT.store.getVideo(x)) : []);
    P.nextProvider = (manual) => {
      if (q.get('station') && WT.discover) {
        const station = WT.discover.stationFor(v);
        const i = station.queue.findIndex((x) => x.id === v.id);
        const n = station.queue[i + 1];
        if (n) return { hash: '#/watch/' + n.id + '?station=1', video: n, immediate: !!manual };
      }
      if (pl) {
        const o = order(); const i = o.indexOf(v.id); let n = o[i + 1];
        if (!n && plState.loop) n = o[0];
        if (n) { const nv = WT.store.getVideo(n); return { hash: '#/watch/' + n + '?list=' + listId + (plState.shuffle ? '&shuffle=1' : ''), video: nv, immediate: true }; }
        if (!manual) return null;
      }
      const rec = WT.recommend(v, 1)[0]; return rec ? { hash: '#/watch/' + rec.id, video: rec } : null;
    };
    P.prevProvider = () => { if (!pl) return null; const o = order(); const i = o.indexOf(v.id); return i > 0 ? '#/watch/' + o[i - 1] + '?list=' + listId : null; };

    const owner = main.querySelector('.w-owner');
    const paintOwner = () => { const c = WT.store.getChannel(v.ch); owner.innerHTML = `<a href="#/channel/${esc(c.id)}">${WT.ui.chHex(c, 44)}</a><div><a class="on-name" href="#/channel/${esc(c.id)}">${esc(c.name)}${c.verified ? verified() : ''}</a><small>${fmtCount(c.subs)} subscribers</small></div>${WT.ui.subBtn(c.id)}`; };
    const actions = main.querySelector('.w-actions');
    const paintActions = () => {
      const u = WT.store.U(); const vv = WT.store.getVideo(v.id);
      const liked = u && u.liked.includes(v.id), disliked = u && u.disliked.includes(v.id);
      actions.innerHTML = `<div class="seg"><button data-a="like" class="${liked ? 'on' : ''}" aria-label="Like">${icon('like')} ${fmtCount(vv.likes)}</button><button data-a="dislike" class="${disliked ? 'on' : ''}" aria-label="Dislike">${icon('dislike')}</button></div>
        <button class="btn" data-a="share">${icon('share')} Share</button><button class="btn" data-a="save">${icon('save')} Save</button>
        <button class="btn icon" data-a="more" aria-label="More">${icon('moreh')}</button>`;
    };
    actions.addEventListener('click', (e) => {
      const b = e.target.closest('[data-a]'); if (!b) return; const a = b.dataset.a;
      if (a === 'like' || a === 'dislike') { if (!WT.ui.requireAuth('Sign in to rate this video.')) return; const r = WT.store.rate(v.id, a); paintActions(); if (r === 'like') WT.toast('Added to Liked videos'); else if (a === 'like') WT.toast('Removed from Liked videos'); else if (r === 'dislike') WT.toast('You dislike this video'); return; }
      if (a === 'share') WT.ui.shareModal(v);
      if (a === 'save') WT.ui.saveModal(v.id);
      if (a === 'more') WT.ui.menu(b, `${v.captions ? `<button data-act="tr">${icon('list')}<span>Show transcript</span></button>` : ''}<button data-act="wl">${icon('clock')}<span>Watch later</span></button><button data-act="report">${icon('flag')}<span>Report</span></button>${WT.store.me() && (WT.store.isAdmin() || v.owner === WT.store.me().id) ? `<hr>${v.owner === WT.store.me().id ? `<a href="#/studio">${icon('edit')}<span>Edit in Studio</span></a>` : ''}<button data-act="del">${icon('trash')}<span>${v.owner === WT.store.me().id ? 'Delete video' : 'Delete video (admin)'}</span></button>` : ''}`, { onAct: (x) => {
        if (x === 'wl') WT.ui.toggleWL(v.id);
        if (x === 'del') WT.ui.confirmDelete(v, () => { WT.player.stop(); WT.go('#/'); });
        if (x === 'report') { if (!WT.ui.requireAuth('Sign in to report videos.')) return; const m = WT.ui.modal('Report video', `<p style="margin:0 0 12px;color:var(--ink-2)">Flag this video for review by the WUNDERLAND TV team.</p><label class="field"><span>What’s wrong? (optional)</span><textarea class="textarea" maxlength="500" data-r></textarea></label>`, { foot: '<button class="btn ghost" data-close>Cancel</button><button class="btn solid" data-ok>Report</button>' }); m.q('[data-ok]').onclick = () => { const r = m.q('[data-r]').value.trim(); m.close(); WT.store.report(v.id, r).then(() => WT.toast('Thanks. The team will review this video.'), (e) => WT.toast(e.message)); }; }
        if (x === 'tr') transcript(v);
      } });
    });
    const desc = main.querySelector('.desc');
    const chapters = parseChapters(v.desc, v.duration);
    const tags = v.tags.slice(0, 3).map((t) => '#' + t.replace(/\s+/g, '')).join(' ');
    const paintDesc = (open) => {
      const vv = WT.store.getVideo(v.id); const c = WT.store.getChannel(v.ch);
      desc.classList.toggle('open', open);
      desc.dataset.seekVid = v.id;
      desc.innerHTML = `<div class="desc-top"><span>${open ? fmtFull(vv.views) : fmtCount(vv.views)} views</span><span>${open ? fmtDate(vv.published) : ago(vv.published)}</span><span class="tagl">${linkify(tags)}</span>${v.captions ? '<span class="tag">CC</span>' : ''}</div>
        <div class="desc-text">${linkify(v.desc)}</div>
        ${open && chapters.length ? `<div class="label" style="margin-top:14px">Chapters</div><div class="chap-list">${chapters.map((cp) => `<button class="chap" data-seek="${cp.t}"><div class="ct" style="background-image:url('${esc(v.thumb)}')"><span>${fmtTime(cp.t)}</span></div><b>${esc(cp.title)}</b></button>`).join('')}</div>` : ''}
        ${open ? `<div class="desc-ch"><a href="#/channel/${esc(c.id)}">${WT.ui.chHex(c, 52)}</a><div><a class="on-name" href="#/channel/${esc(c.id)}" style="font-family:var(--display);font-weight:600">${esc(c.name)}</a><div class="muted" style="font-size:12.5px">${fmtCount(c.subs)} subscribers</div></div><span style="flex:1"></span><a class="btn line sm" href="#/channel/${esc(c.id)}/videos">Videos</a><a class="btn line sm" href="#/channel/${esc(c.id)}/about">About</a></div>` : ''}
        <span class="more" data-more>${open ? 'Show less' : '…more'}</span>`;
    };
    desc.addEventListener('click', (e) => {
      if (e.target.closest('[data-more]')) { e.stopPropagation(); const open = !desc.classList.contains('open'); paintDesc(open); if (!open) desc.scrollIntoView({ block: 'nearest' }); return; }
      if (e.target.closest('a, button')) return;
      if (!desc.classList.contains('open')) paintDesc(true);
    });
    WT.comments.render(main.querySelector('.comments'), v.id);

    const side = main.querySelector('.w-side');
    const paintSide = () => {
      let html = '';
      if (pl) {
        const o = order(); const i = o.indexOf(v.id);
        const owner = pl.channel ? pl.channel.name : pl.owner ? pl.owner.name : '';
        html += `<div class="plpanel"><div class="plpanel-head"><a href="#/playlist/${esc(pl.id)}"><h3>${esc(pl.name)}</h3></a><small>${esc(owner)} · ${i + 1} / ${o.length}</small>
          <div class="row"><button class="icon-btn sm ${plState.loop ? 'on' : ''}" data-pl="loop" title="Loop playlist">${icon('loop')}</button><button class="icon-btn sm ${plState.shuffle ? 'on' : ''}" data-pl="shuffle" title="Shuffle playlist">${icon('shuffle')}</button></div></div>
          <div class="plpanel-list">${o.map((id, k) => { const x = WT.store.getVideo(id); return `<a class="plitem ${id === v.id ? 'now' : ''}" href="#/watch/${esc(id)}?list=${esc(pl.id)}${plState.shuffle ? '&shuffle=1' : ''}"><span class="n">${id === v.id ? '▶' : k + 1}</span><span class="thumb"><img src="${esc(x.thumb)}" alt=""><span class="dur">${fmtTime(x.duration)}</span></span><span><h4>${esc(x.title)}</h4><p>${esc((WT.store.getChannel(x.ch) || {}).name || '')}</p></span></a>`; }).join('')}</div></div>`;
      }
      const recs = WT.recommend(v, 18, sideFilter);
      html += `<div class="upnext-head"><div class="label">Up next</div><label class="auto">Autoplay <input type="checkbox" class="switch" data-auto ${st().settings.autoplay ? 'checked' : ''}></label></div>
        <div class="side-chips">${[['all', 'All'], ['channel', 'From ' + ch.name], ['related', 'Related']].map(([k, l]) => `<button class="chip ${k === sideFilter ? 'on' : ''}" data-sf="${k}">${esc(l)}</button>`).join('')}</div>
        ${recs.length ? recs.map((x) => WT.ui.rcard(x)).join('') : `<div class="upnext-empty"><p>${sideFilter === 'all' ? 'Nothing else to watch yet.' : 'No matching videos yet.'}</p>${sideFilter === 'all' ? `<button class="btn line sm" data-upload>${icon('upload')} Upload a video</button>` : ''}</div>`}`;
      side.innerHTML = html;
      const now = side.querySelector('.plitem.now'); if (now) now.parentElement.scrollTop = now.offsetTop - now.parentElement.offsetTop - 60;
    };
    side.addEventListener('click', (e) => {
      const sf = e.target.closest('[data-sf]'); if (sf) { sideFilter = sf.dataset.sf; paintSide(); return; }
      const b = e.target.closest('[data-pl]'); if (b) { if (b.dataset.pl === 'loop') plState.loop = !plState.loop; else { plState.shuffle = !plState.shuffle; plState.order = plState.shuffle ? pl.items.slice().sort(() => Math.random() - 0.5) : null; } paintSide(); WT.toast(b.dataset.pl === 'loop' ? 'Loop ' + (plState.loop ? 'on' : 'off') : 'Shuffle ' + (plState.shuffle ? 'on' : 'off')); }
    });
    side.addEventListener('change', (e) => { if (e.target.matches('[data-auto]')) { st().settings.autoplay = e.target.checked; WT.store.save(); WT.player.video.dispatchEvent(new Event('ratechange')); WT.emit('autoplay'); } });
    paintOwner(); paintActions(); paintDesc(false); paintSide();
    if (WT.v3) WT.v3.wireWatch(main, v);
    const onSubs = () => paintOwner(); const onView = () => paintDesc(desc.classList.contains('open'));
    const onAuto = () => { const s = side.querySelector('[data-auto]'); if (s) s.checked = st().settings.autoplay; };
    const onChap = () => { paintDesc(true); desc.scrollIntoView({ behavior: 'smooth', block: 'center' }); };
    WT.on('subs', onSubs); WT.on('viewcount', onView); WT.on('autoplay', onAuto); WT.on('openchapters', onChap);
    document.title = v.title + ' — WUNDERLAND TV';
    return () => { WT.off('subs', onSubs); WT.off('viewcount', onView); WT.off('autoplay', onAuto); WT.off('openchapters', onChap); document.body.classList.remove('watch-page'); WT.player.nextProvider = null; WT.player.prevProvider = null; };
  };
  function transcript(v) {
    const cues = (window.WT_CAPTIONS || {})[v.captions] || [];
    const m = WT.ui.modal('Transcript', `<div data-seek-vid="${esc(v.id)}" style="max-height:60vh;overflow:auto">${cues.map((c) => `<div style="display:flex;gap:14px;padding:8px 0;border-bottom:1px solid var(--line)"><a class="ts" data-seek="${Math.floor(c[0])}" style="min-width:52px">${fmtTime(c[0])}</a><span>${esc(c[2])}</span></div>`).join('')}</div>`, { noFocus: true });
    m.body.addEventListener('click', (e) => { if (e.target.closest('[data-seek]')) m.close(); });
  }

  /* ---------- SEARCH RESULTS ---------- */
  function score(v, terms) {
    const t = v.title.toLowerCase(), d = v.desc.toLowerCase(), tags = v.tags.join(' ').toLowerCase(), ch = (WT.store.getChannel(v.ch) || {}).name.toLowerCase();
    let s = 0; for (const w of terms) { if (t.includes(w)) s += 3; if (tags.includes(w)) s += 2; if (ch.includes(w)) s += 2; if (d.includes(w)) s += 1; if (v.cat.toLowerCase().includes(w)) s += 1; }
    return s;
  }
  WT.search = function (query) {
    const terms = query.toLowerCase().replace(/#/g, '').split(/\s+/).filter(Boolean);
    return WT.store.allVideos({ feed: true }).map((v) => ({ v, s: score(v, terms) })).filter((x) => x.s >= terms.length).sort((a, b) => b.s - a.s || b.v.views - a.v.views).map((x) => x.v);
  };
  const FILTERS = {
    date: [['hour', 'Last hour', 3600e3], ['today', 'Today', DAY], ['week', 'This week', 7 * DAY], ['month', 'This month', 30 * DAY], ['year', 'This year', 365 * DAY]],
    type: [['video', 'Video'], ['short', 'Snips'], ['channel', 'Channel'], ['playlist', 'Playlist']],
    dur: [['short', 'Under 4 minutes'], ['medium', '4 – 20 minutes'], ['long', 'Over 20 minutes']],
    feat: [['cc', 'Subtitles/CC'], ['chapters', 'Chapters'], ['new', 'New (7 days)']],
    sort: [['relevance', 'Relevance'], ['date', 'Upload date'], ['views', 'View count'], ['rating', 'Rating']],
  };
  WT.views.results = function (main, parts, q) {
    const query = (q.get('q') || '').trim();
    const f = { date: q.get('date'), type: q.get('type'), dur: q.get('dur'), feat: q.get('feat'), sort: q.get('sort') || 'relevance' };
    const open = q.get('f') === '1';
    const terms = query.toLowerCase().replace(/#/g, '').split(/\s+/).filter(Boolean);
    let vids = query ? WT.search(query) : [];
    if (f.date) { const span = FILTERS.date.find((x) => x[0] === f.date)[2]; vids = vids.filter((v) => Date.now() - v.published <= span); }
    if (f.type === 'video') vids = vids.filter((v) => !v.short);
    if (f.type === 'short') vids = vids.filter((v) => v.short);
    if (f.dur) vids = vids.filter((v) => (f.dur === 'short' ? v.duration < 240 : f.dur === 'medium' ? v.duration >= 240 && v.duration <= 1200 : v.duration > 1200));
    if (f.feat === 'cc') vids = vids.filter((v) => v.captions);
    if (f.feat === 'chapters') vids = vids.filter((v) => parseChapters(v.desc, v.duration).length);
    if (f.feat === 'new') vids = vids.filter((v) => Date.now() - v.published < 7 * DAY);
    if (f.sort === 'date') vids.sort((a, b) => b.published - a.published);
    if (f.sort === 'views') vids.sort((a, b) => b.views - a.views);
    if (f.sort === 'rating') vids.sort((a, b) => b.likes / (b.likes + b.dislikes + 1) - a.likes / (a.likes + a.dislikes + 1));
    if (WT.discoverLogic) vids = WT.discoverLogic.filterCatalog(vids, { q: '', genre: q.get('genre') || '', mood: q.get('mood') || '' });
    const chans = !f.type || f.type === 'channel' ? WT.store.allChannels().filter((c) => terms.length && terms.every((w) => (c.name + ' ' + c.handle + ' ' + c.desc).toLowerCase().includes(w))) : [];
    const allPl = WT.store.searchablePlaylists();
    const pls = !f.type || f.type === 'playlist' ? allPl.filter((p) => p && terms.length && terms.every((w) => (p.name + ' ' + (p.desc || '')).toLowerCase().includes(w))) : [];
    if (f.type === 'channel' || f.type === 'playlist') vids = [];
    const link = (k, val) => { const n = new URLSearchParams(q); if (!val || n.get(k) === val) n.delete(k); else n.set(k, val); n.set('f', '1'); return '#/results?' + n.toString(); };
    const active = Object.entries(f).filter(([k, v]) => v && !(k === 'sort' && v === 'relevance'));
    let html = `<div class="results"><div class="filters-bar"><button class="btn ${open ? 'on' : ''}" data-toggle-f>${icon('filter')} Filters${active.length ? ' (' + active.length + ')' : ''}</button>
      ${active.map(([k, v]) => `<a class="chip on" href="${link(k, v)}" style="display:inline-flex;align-items:center;gap:6px">${esc((FILTERS[k].find((x) => x[0] === v) || [])[1])} ×</a>`).join('')}
      <span class="muted" style="margin-left:auto;font-size:12.5px">${(() => { const n = vids.length + chans.length + pls.length; return fmtCount(n) + (n === 1 ? ' result' : ' results'); })()} for “${esc(query)}”</span></div>`;
    if (WT.discoverLogic) {
      const tune = (k, val) => { const n = new URLSearchParams(q); if (!val || val === 'All') n.delete(k); else n.set(k, val); return '#/results?' + n.toString(); };
      html += `<div class="chips" data-testid="search-filters">${WT.discoverLogic.GENRES.map((g) => `<a class="chip ${(q.get('genre') || 'All') === g ? 'on' : ''}" href="${tune('genre', g)}">${esc(g)}</a>`).join('')}${WT.discoverLogic.MOODS.map((m) => `<a class="chip ${(q.get('mood') || 'All') === m ? 'on' : ''}" href="${tune('mood', m)}">${esc(m)}</a>`).join('')}<a class="chip" href="${esc(WT.logic.musicListenUrl(WT.logic.musicOrigin('', location.hostname), { q: query || 'wunderland' }))}" target="_blank" rel="noopener">MUSIC</a></div>`;
    }
    if (open) html += `<div class="filters">${[['date', 'Upload date'], ['type', 'Type'], ['dur', 'Duration'], ['feat', 'Features'], ['sort', 'Sort by']].map(([k, label]) => `<div><h4>${label}</h4>${FILTERS[k].map((o) => `<button class="${f[k] === o[0] && !(k === 'sort' && o[0] === 'relevance') ? 'on' : ''}" data-href="${link(k, o[0])}">${esc(o[1])}</button>`).join('')}</div>`).join('')}</div>`;
    html += chans.map((c) => `<div class="chcard"><a class="hexwrap" href="#/channel/${esc(c.id)}">${WT.ui.chHex(c, 136)}</a><div><a href="#/channel/${esc(c.id)}"><h3>${esc(c.name)}${c.verified ? verified() : ''}</h3></a><p>${esc(c.handle)} · ${fmtCount(c.subs)} subscribers · ${WT.store.channelVideos(c.id).length} videos</p><p>${esc(c.desc.split('\n')[0])}</p></div><div>${WT.ui.subBtn(c.id)}</div></div>`).join('');
    html += pls.map((p) => `<div class="hcard">${(() => { const fv = WT.store.getVideo(p.items[0]); return `<div class="plcard" style="animation:none"><div class="stack"><a class="thumb" href="#/playlist/${esc(p.id)}">${fv ? `<img src="${esc(fv.thumb)}" alt="">` : ''}<span class="count">${icon('playlist')}${p.items.length} videos</span></a></div></div>`; })()}<div><a href="#/playlist/${esc(p.id)}"><h3>${esc(p.name)}</h3></a><div class="meta">${esc(p.channel ? p.channel.name : p.owner ? p.owner.name : '')} · Playlist</div><div class="snip" style="margin-top:10px">${esc(p.desc || '')}</div><p><a class="btn line sm" href="#/playlist/${esc(p.id)}" style="margin-top:12px">View full playlist</a></p></div></div>`).join('');
    const shorts = !f.type && vids.filter((v) => v.short);
    const longs = f.type ? vids : vids.filter((v) => !v.short);
    html += longs.slice(0, 3).map((v) => WT.ui.hcard(v, { tags: true })).join('');
    if (shorts && shorts.length) html += `<section class="shelf" style="margin:10px 0 30px"><div class="shelf-head"><h2>${icon('shorts')} Snips</h2></div><div class="shorts-row">${shorts.slice(0, 5).map((v, i) => WT.ui.scard(v, i)).join('')}</div></section>`;
    html += longs.slice(3).map((v) => WT.ui.hcard(v, { tags: true })).join('');
    if (!vids.length && !chans.length && !pls.length) html += WT.ui.empty({ icon: 'search', title: 'No', em: 'results.', text: `Nothing matches “${esc(query)}”${active.length ? ' with these filters' : ''}. Try different keywords${active.length ? ', or clear the filters' : ''}.`, actions: active.length ? `<a class="btn" href="#/results?q=${encodeURIComponent(query)}">Clear filters</a>` : `<a class="btn" href="#/">Back to home →</a>` });
    main.innerHTML = `<div class="page">${html}</div></div>`;
    if (WT.discover && WT.discover.attachSearch) WT.discover.attachSearch(main, q);
    main.querySelector('[data-toggle-f]').onclick = () => { const n = new URLSearchParams(q); if (open) n.delete('f'); else n.set('f', '1'); WT.go('#/results?' + n.toString()); };
    main.addEventListener('click', (e) => { const b = e.target.closest('[data-href]'); if (b) WT.go(b.dataset.href); });
    document.title = query + ' — WUNDERLAND TV';
  };

  /* ---------- CHANNEL ---------- */
  WT.views.channel = function (main, parts, q) {
    const id = decodeURIComponent(parts[1] || ''); const tab = parts[2] || 'home';
    const ch = WT.store.getChannel(id);
    if (!WT._fetchedChannel && id) { // pull this channel's full catalog (videos, playlists) from the server; re-render only if it differs
      const at = location.hash, first = !ch;
      const sig = () => JSON.stringify([WT.store.getChannel(id), WT.store.channelVideos(id, true).map((v) => [v.id, v.views, v.title]), WT.store.playlistsFor(id).map((p) => [p.id, p.items.length])]);
      const before = sig();
      if (first) main.innerHTML = '<div class="page"></div>';
      WT.store.fetchChannel(id).then(() => true, () => false).then((ok) => {
        if (location.hash !== at || (!first && (!ok || sig() === before))) return;
        WT._fetchedChannel = true; try { WT.route(); } finally { WT._fetchedChannel = false; }
      });
      if (first) return;
    }
    if (!ch) { main.innerHTML = `<div class="page"><div class="empty"><div class="display">Channel <em>not found.</em></div><a class="btn" href="#/">Return home →</a></div></div>`; return; }
    const all = WT.store.channelVideos(id, true);
    const longs = all.filter((v) => !v.short), shorts = all.filter((v) => v.short);
    const pls = (ch.own ? WT.store.U().playlists.map((p) => WT.store.getPlaylist(p.id)) : WT.store.playlistsFor(id)).filter(Boolean);
    const views = all.reduce((a, v) => a + v.views, 0);
    const sort = q.get('sort') || 'latest'; const cq = (q.get('q') || '').toLowerCase();
    const tabs = [['home', 'Home'], ['videos', 'Videos'], ['shorts', 'Snips'], ['playlists', 'Playlists'], ['about', 'About']];
    let body = '';
    const sorted = (list) => { const l = list.slice(); if (sort === 'popular') l.sort((a, b) => b.views - a.views); else if (sort === 'oldest') l.sort((a, b) => a.published - b.published); else l.sort((a, b) => b.published - a.published); return l; };
    const sortChips = (t) => `<div class="chips" style="padding-top:0">${[['latest', 'Latest'], ['popular', 'Popular'], ['oldest', 'Oldest']].map(([k, l]) => `<a class="chip ${sort === k ? 'on' : ''}" href="#/channel/${esc(id)}/${t}?sort=${k}" style="display:inline-flex;align-items:center">${l}</a>`).join('')}</div>`;
    const emptyTab = (t) => WT.ui.empty({ compact: true, icon: t === 'shorts' ? 'shorts' : t === 'playlists' ? 'playlist' : 'play', title: 'No ' + (t === 'shorts' ? 'Snips' : t), em: 'yet.',
      text: ch.own ? (t === 'playlists' ? 'Public playlists you create appear here.' : `Publish your first ${t === 'shorts' ? 'Snip (a vertical or square video up to 90 seconds)' : 'video'} and it will appear here.`) : `${esc(ch.name)} hasn’t published any ${t} yet.`,
      actions: ch.own ? (t === 'playlists' ? '<a class="btn" href="#/playlists">Your playlists →</a>' : WT.ui.uploadBtn(t === 'shorts' ? 'Upload a Snip' : 'Upload a video')) : (WT.store.isSubbed(id) ? '' : WT.ui.subBtn(id)) });
    if (cq) {
      const res = all.filter((v) => (v.title + ' ' + v.desc).toLowerCase().includes(cq));
      body = res.length ? `<div class="label" style="margin-bottom:16px">Results for “${esc(cq)}”</div>` + res.map((v) => WT.ui.hcard(v)).join('') : WT.ui.empty({ compact: true, icon: 'search', title: 'No', em: 'matches.', text: `This channel has no videos matching “${esc(cq)}”.` });
    } else if (tab === 'home') {
      const feat = ch.own ? sorted(longs)[0] : longs.slice().sort((a, b) => b.views - a.views)[0];
      if (!all.length) body = emptyTab('videos');
      else {
        if (feat) body += `<div class="featured">${WT.ui.thumbHTML(feat, { hint: false })}<div><div class="eyebrow" style="margin-bottom:10px">${ch.own ? 'Latest upload' : 'Featured'}</div><a href="#/watch/${esc(feat.id)}"><h2>${esc(feat.title)}</h2></a><div class="muted" style="font-size:12.5px;margin-bottom:10px">${WT.ui.metaLine(feat)}</div><p>${esc(feat.desc.split('— — —')[0].trim())}</p></div></div>`;
        if (longs.length) body += `<section class="lib-sec" style="border:0;padding-top:0"><div class="shelf-head"><h2>Videos</h2><a class="btn line sm" href="#/channel/${esc(id)}/videos">View all →</a></div><div class="row-grid">${sorted(longs).slice(0, 8).map((v, i) => WT.ui.card(v, i)).join('')}</div></section>`;
        if (shorts.length) body += `<section class="lib-sec"><div class="shelf-head"><h2>${icon('shorts')} Snips</h2><a class="btn line sm" href="#/channel/${esc(id)}/shorts">View all →</a></div><div class="shorts-row">${shorts.slice(0, 6).map((v, i) => WT.ui.scard(v, i)).join('')}</div></section>`;
        if (pls.length) body += `<section class="lib-sec"><div class="shelf-head"><h2>Playlists</h2><a class="btn line sm" href="#/channel/${esc(id)}/playlists">View all →</a></div><div class="row-grid">${pls.slice(0, 4).map(WT.ui.plcard).join('')}</div></section>`;
      }
    } else if (tab === 'videos') body = longs.length ? sortChips('videos') + `<div class="grid">${sorted(longs).map((v, i) => WT.ui.card(v, i)).join('')}</div>` : emptyTab('videos');
    else if (tab === 'shorts') body = shorts.length ? sortChips('shorts') + `<div class="shorts-row">${sorted(shorts).map((v, i) => WT.ui.scard(v, i)).join('')}</div>` : emptyTab('shorts');
    else if (tab === 'playlists') body = pls.length ? `<div class="row-grid">${pls.map(WT.ui.plcard).join('')}</div>` : emptyTab('playlists');
    else if (tab === 'about') body = `<div class="about"><div><h3>Description</h3><div class="text">${linkify(ch.desc || 'No description yet.', false)}</div>${ch.links && ch.links.length ? `<h3 style="margin-top:28px">Links</h3>${ch.links.map((l) => `<div style="padding:6px 0"><span class="muted">${icon('link')}</span> <span>${esc(l)}</span> </div>`).join('')}` : ''}</div>
      <div class="stat-list"><div><span>Handle</span>${esc(ch.handle)}</div><div><span>Joined</span>${fmtDate(new Date(ch.joined).getTime())}</div><div><span>Subscribers</span>${fmtFull(ch.subs)}</div><div><span>Videos</span>${all.length}</div><div><span>Total views</span>${fmtFull(views)}</div>${ch.location ? `<div><span>Location</span>${esc(ch.location)}</div>` : ''}<div style="border:0;padding-top:18px"><button class="btn line sm" data-sharech>${icon('share')} Share channel</button></div></div></div>`;
    main.innerHTML = `<div class="page"><div class="ch-banner">${WT.bannerHTML(ch)}</div>
      <div class="ch-head">${WT.ui.chHex(ch, 150)}<div><h1>${esc(ch.name)}${ch.verified ? verified() : ''}</h1><div class="sub"><b>${esc(ch.handle)}</b> · ${fmtCount(ch.subs)} subscribers · ${all.length} videos</div>
        <div class="about-l" data-about>${esc((ch.desc || 'More about this channel').split('\n')[0])} ›</div>
        <div class="row">${ch.own ? `<button class="btn" data-customize>${icon('edit')} Customize channel</button><a class="btn" href="#/studio">${icon('studio')} Manage videos</a>` : WT.ui.subBtn(id)}${WT.store.isAdmin() && !ch.own ? `<button class="btn" data-delch>${icon('trash')} Delete channel (admin)</button>` : ''}</div></div></div>
      <nav class="tabs">${tabs.map(([k, l]) => `<a href="#/channel/${esc(id)}/${k}" class="${k === tab && !cq ? 'on' : ''}">${l}</a>`).join('')}<label class="tab-search">${icon('search')}<input placeholder="Search channel" value="${esc(cq)}"></label></nav>
      ${body}${footer()}</div>`;
    main.querySelector('.tab-search input').addEventListener('keydown', (e) => { if (e.key === 'Enter') WT.go(`#/channel/${id}/${tab}${e.target.value.trim() ? '?q=' + encodeURIComponent(e.target.value.trim()) : ''}`); });
    main.querySelector('[data-about]').onclick = () => WT.go('#/channel/' + id + '/about');
    const cz = main.querySelector('[data-customize]'); if (cz) cz.onclick = () => customize(ch);
    const dc = main.querySelector('[data-delch]'); if (dc) dc.onclick = () => WT.ui.confirmBox('Delete channel', `Permanently delete <b>${esc(ch.name)}</b> (${esc(ch.handle)})? Its account, videos, files, comments and playlists are removed for everyone.`, 'Delete channel', () => WT.store.adminDeleteChannel(id).then(() => { WT.toast('Channel deleted'); WT.go('#/'); }, (e) => WT.toast(e.message)));
    const sc = main.querySelector('[data-sharech]'); if (sc) sc.onclick = async () => { const url = WT.shareURL('#/channel/' + id); try { await navigator.clipboard.writeText(url); } catch (e) {} WT.toast('Channel link copied'); };
    const onSubs = () => WT.route(); WT.on('subs', onSubs);
    document.title = ch.name + ' — WUNDERLAND TV';
    return () => WT.off('subs', onSubs);
  };
  /* read an image file, scale it down on a canvas and return a JPEG data URL (keeps uploads small) */
  WT.imageData = function (file, maxW, maxH, cover) {
    return new Promise((resolve, reject) => {
      if (!file || !/^image\/(jpeg|png|webp|gif)$/.test(file.type)) return reject(new Error('Choose a JPEG, PNG, WebP or GIF image.'));
      const url = URL.createObjectURL(file); const img = new Image();
      img.onload = () => {
        const sw = img.naturalWidth, sh = img.naturalHeight; let sx = 0, sy = 0, cw = sw, chh = sh;
        if (cover) { const r = maxW / maxH; if (sw / sh > r) { cw = sh * r; sx = (sw - cw) / 2; } else { chh = sw / r; sy = (sh - chh) / 2; } }
        const k = Math.min(1, maxW / cw, maxH / chh); const c = document.createElement('canvas');
        c.width = Math.max(1, Math.round(cw * k)); c.height = Math.max(1, Math.round(chh * k));
        const g = c.getContext('2d'); g.fillStyle = '#fff'; g.fillRect(0, 0, c.width, c.height); g.drawImage(img, sx, sy, cw, chh, 0, 0, c.width, c.height);
        URL.revokeObjectURL(url); resolve(c.toDataURL('image/jpeg', 0.86));
      };
      img.onerror = () => { URL.revokeObjectURL(url); reject(new Error('That image could not be read.')); };
      img.src = url;
    });
  };
  function customize(ch) {
    const f = { avatar: undefined, banner: undefined };
    const prev = (k) => { const src = f[k] !== undefined ? f[k] : k === 'avatar' ? ch.avatar : ch.bannerImg; return src ? `<img src="${esc(src)}" alt="" style="${k === 'avatar' ? 'width:64px;height:64px;object-fit:cover;clip-path:polygon(25% 0,75% 0,100% 50%,75% 100%,25% 100%,0 50%)' : 'width:100%;max-width:260px;aspect-ratio:6/1;object-fit:cover;border:1px solid var(--line)'}">` : '<span class="muted" style="font-size:12.5px">None</span>'; };
    const imgRow = (k, label) => `<div class="field"><span>${label}</span><div style="display:flex;align-items:center;gap:12px;flex-wrap:wrap"><span data-prev="${k}">${prev(k)}</span><label class="btn sm line" style="cursor:pointer">${icon('image')} Upload<input type="file" accept="image/jpeg,image/png,image/webp,image/gif" data-file="${k}" hidden></label><button class="btn sm ghost" data-rm="${k}">Remove</button></div></div>`;
    const m = WT.ui.modal('Customize channel', `${imgRow('avatar', 'Picture')}${imgRow('banner', 'Banner image')}
      <label class="field"><span>Name</span><input class="input" data-n maxlength="50" value="${esc(ch.name)}"></label>
      <label class="field"><span>Handle</span><input class="input" data-h maxlength="31" value="${esc(ch.handle)}"></label>
      <label class="field"><span>Description</span><textarea class="textarea" data-d maxlength="1000">${esc(ch.desc || '')}</textarea></label>
      <label class="field"><span>Location</span><input class="input" data-l maxlength="80" value="${esc(ch.location || '')}"></label>`, { foot: '<button class="btn ghost" data-close>Cancel</button><button class="btn solid" data-ok>Publish</button>', noFocus: true });
    m.body.addEventListener('change', async (e) => {
      const inp = e.target.closest('[data-file]'); if (!inp || !inp.files[0]) return; const k = inp.dataset.file;
      try { f[k] = await WT.imageData(inp.files[0], k === 'avatar' ? 400 : 2048, k === 'avatar' ? 400 : 1152, k === 'avatar'); m.q(`[data-prev="${k}"]`).innerHTML = prev(k); } catch (x) { WT.toast(x.message); }
      inp.value = '';
    });
    m.body.addEventListener('click', (e) => { const r = e.target.closest('[data-rm]'); if (!r) return; e.preventDefault(); f[r.dataset.rm] = null; m.q(`[data-prev="${r.dataset.rm}"]`).innerHTML = prev(r.dataset.rm); });
    const ok = m.q('[data-ok]');
    ok.onclick = async () => {
      const n = m.q('[data-n]').value.trim(); const hh = m.q('[data-h]').value.trim().replace(/\s+/g, '').replace(/^@/, '');
      if (!n) { m.q('[data-n]').focus(); return; }
      const patch = { name: n, handle: hh, about: m.q('[data-d]').value.trim(), location: m.q('[data-l]').value.trim() };
      if (f.avatar !== undefined) patch.avatar = f.avatar; if (f.banner !== undefined) patch.banner = f.banner;
      ok.disabled = true;
      try { await WT.store.updateChannel(patch); m.close(); WT.toast('Channel updated'); WT.emit('account'); } catch (x) { ok.disabled = false; WT.toast(x.message); }
    };
  }
})(window.WT);
