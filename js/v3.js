/* WUNDERLAND TV 3.0: feed, analytics, Sparks preview, Music links, collab, PWA, player extras. */
(function (WT) {
  const L = () => WT.logic;
  const { esc, icon, fmtCount, fmtFull, fmtTime } = WT.u;
  const LEDGER_KEY = 'wunderlandtv.v3';
  const DEMO_KEY = 'wunderlandtv.v3.demo';

  function blank() {
    return { v: 1, sources: L().emptySources(), watch: {}, tips: [], unlocks: [], owned: [], requests: [], members: {}, shows: [], preview: false, overlay: {}, downloads: [], sparked: 0, landing: false };
  }
  function key() { return WT.demo && WT.demo.active ? DEMO_KEY : LEDGER_KEY; }
  function loadLedger() {
    try { return Object.assign(blank(), JSON.parse(localStorage.getItem(key()) || '{}')); } catch (e) { return blank(); }
  }
  function saveLedger(s) { try { localStorage.setItem(key(), JSON.stringify(s)); } catch (e) { /* ignore */ } }
  function updateLedger(fn) { const s = loadLedger(); const n = fn(s) || s; saveLedger(n); return n; }

  function flag() {
    const cfg = (WT.store && WT.store.config && WT.store.config()) || {};
    let preview = false;
    try { if (localStorage.getItem('WT_MONETIZATION') === '1') preview = true; } catch (e) { /* ignore */ }
    if (WT.demo && WT.demo.active && WT.demo.state) preview = preview || !!WT.demo.state.preview;
    else preview = preview || !!loadLedger().preview;
    const base = L().monetizationState({ config: cfg, preview });
    if (WT.bridge && WT.bridge.connected()) {
      return { on: true, paymentsLive: WT.bridge.paymentsLive(), preview: !WT.bridge.paymentsLive(), server: true, connected: true };
    }
    return Object.assign({ connected: false }, base);
  }
  function balance() {
    if (WT.bridge && WT.bridge.connected() && WT.bridge.balance() != null) return WT.bridge.balance();
    if (WT.demo && WT.demo.active && WT.demo.state) return WT.demo.state.sparks;
    return loadLedger().sparked || 0;
  }
  function setBalance(n) {
    if (WT.demo && WT.demo.active && WT.demo.state) { WT.demo.state.sparks = n; try { sessionStorage.setItem('wt.demo.session', JSON.stringify(WT.demo.state)); } catch (e) { /* ignore */ } return; }
    updateLedger((s) => { s.sparked = n; return s; });
  }
  function bag() {
    if (WT.demo && WT.demo.active && WT.demo.state) return WT.demo.state;
    return loadLedger();
  }
  function saveBag(mutator) {
    if (WT.demo && WT.demo.active && WT.demo.state) {
      mutator(WT.demo.state);
      try { sessionStorage.setItem('wt.demo.session', JSON.stringify(WT.demo.state)); } catch (e) { /* ignore */ }
      return WT.demo.state;
    }
    return updateLedger(mutator);
  }
  function decorate(v) {
    if (!v) return v;
    const o = (loadLedger().overlay || {})[v.id];
    return o ? Object.assign({}, v, o) : v;
  }
  function ownedSet() {
    const b = bag();
    return new Set(b.owned || []);
  }
  function lockOf(v) {
    const d = decorate(v);
    return L().lockState(d, { flagOn: flag().on, owned: ownedSet().has(d.id), now: Date.now() });
  }

  function musicOrigin() {
    let custom = '';
    try { custom = localStorage.getItem('WL_MUSIC_URL') || ''; } catch (e) { /* ignore */ }
    if (!custom && WT.account && WT.account.site) {
      const site = WT.account.site;
      if (!/localhost|127\.0\.0\.1/.test(site)) return site.replace(/\/$/, '');
    }
    return L().musicOrigin(custom, location.hostname);
  }
  function listenHref(v) {
    const d = decorate(v);
    return L().musicListenUrl(musicOrigin(), { q: d.musicQuery || d.title, isrc: d.musicIsrc || '' });
  }

  WT.feed = {
    homeHTML() {
      const mine = WT.store.U();
      const videos = WT.store.allVideos({ feed: true });
      const shelves = L().buildShelves({ videos, mine });
      if (!shelves.length) return '';
      return `<div class="feed-personal" data-testid="home-feed">${shelves.map((s) => `<section class="shelf feed-shelf" data-shelf="${esc(s.id)}"><div class="shelf-head"><h2>${esc(s.title)}</h2></div><div class="hrow">${s.items.map((v, i) => WT.ui.card(v, i)).join('')}</div></section>`).join('')}</div>`;
    },
  };

  function seriesFrom(a) {
    const b = bag();
    const mine = WT.store.myVideos();
    return L().analyticsModel({
      days: (a && a.days) || b.days || [],
      watchByVideo: (a && a.watch) || b.watch || {},
      videos: mine,
      sources: (a && a.sources) || b.sources || {},
      tips: flag().on ? ((a && a.tips) || b.tips || []) : [],
      unlocks: flag().on ? ((a && a.unlocks) || b.unlocks || []) : [],
      now: Date.now(),
    });
  }
  function svgLine(series, key, color) {
    const c = L().chartPoints(series, key, 640, 140);
    const d = c.pts.map((p, i) => (i ? 'L' : 'M') + p[0].toFixed(1) + ' ' + p[1].toFixed(1)).join(' ');
    const bars = c.vals.map((n, i) => {
      const x = (c.w / c.vals.length) * i + 2;
      const bh = Math.max(1, (n / c.max) * (c.h - 16));
      return `<rect x="${x.toFixed(1)}" y="${(c.h - 8 - bh).toFixed(1)}" width="${Math.max(2, c.w / c.vals.length - 4).toFixed(1)}" height="${bh.toFixed(1)}" fill="${color}" opacity="${n ? 0.85 : 0.15}"/>`;
    }).join('');
    return `<svg viewBox="0 0 ${c.w} ${c.h}" class="chart" role="img" preserveAspectRatio="none">${key === 'views' ? bars : ''}<path d="${d}" fill="none" stroke="${color}" stroke-width="2"/></svg>`;
  }
  WT.v3Charts = { seriesFrom, svgLine };

  function analyticsHTML(a) {
    a = Object.assign({ subs: 0, totals: { views: 0, likes: 0, comments: 0 }, storage: { mineMb: 0, userQuotaMb: 0, usedMb: 0, quotaMb: 0 }, days: [] }, a || {});
    const m = seriesFrom(a);
    const f = flag();
    const srcMax = Math.max(1, ...Object.values(m.sources));
    const moneyNote = f.connected
      ? (f.paymentsLive ? 'Tips and unlocks use your WUNDERLAND MUSIC Sparks wallet.' : 'MUSIC answered, but paymentsLive is off. Balances sync; cards are not charged from TV.')
      : 'Sparks preview is on this browser only. TV has no payment processor — nothing is charged. Real Sparks stay on music.wunderland.gg.';
    return `<div data-testid="analytics-dash"><div class="stats"><div><b>${fmtCount(a.subs)}</b><span>Subscribers</span></div><div><b>${fmtCount(a.totals.views)}</b><span>Lifetime views</span></div><div><b>${fmtCount(m.views28)}</b><span>Views · 28 days</span></div><div><b>${fmtFull(Math.round(m.watchSeconds / 60))}</b><span>Watch minutes · 28 days</span></div>${f.on ? `<div><b>${fmtCount(m.earningsSparks)}</b><span>Sparks earned</span></div>` : ''}</div>
      <div class="chart-grid"><section><h3>Views</h3>${svgLine(m.series, 'views', 'var(--ink)')}<p class="muted">One counted view per viewer per video every 6 hours, from the TV server when it is connected. Demo fills a local series.</p></section>
      <section><h3>Watch time</h3>${svgLine(m.series, 'watch', 'var(--accent)')}<p class="muted">Minutes are recorded while you watch. On the server they stay in your browser until watch-time columns ship.</p></section></div>
      <h3>Audience sources</h3>
      <div class="src-list">${Object.keys(m.sources).map((k) => `<div class="src-row"><span>${esc(k)}</span><i style="width:${Math.round((m.sources[k] / srcMax) * 100)}%"></i><b>${m.sources[k]}</b></div>`).join('')}</div>
      <p class="muted">Where viewers entered. Music means a referrer from music.wunderland.gg. This device records its own landing; the demo ships a full mix.</p>
      <h3>Top videos</h3>
      ${m.top.length ? `<div class="table-wrap"><table class="table"><thead><tr><th>Title</th><th>Type</th><th>Views</th><th>Likes</th></tr></thead><tbody>${m.top.map((v) => `<tr><td><a href="${v.short ? '#/snips/' : '#/watch/'}${esc(v.id)}">${esc(v.title)}</a></td><td>${v.short ? 'Snip' : 'Video'}</td><td>${fmtFull(v.views)}</td><td>${fmtFull(v.likes)}</td></tr>`).join('')}</tbody></table></div>` : '<p class="muted">Nothing published yet.</p>'}
      ${f.on ? `<h3>Earnings</h3><div class="stats"><div><b>${fmtCount(m.tipSparks)}</b><span>Tips · live</span></div><div><b>${fmtCount(m.unlockSparks)}</b><span>Premieres & paid</span></div><div><b>${fmtCount(balance())}</b><span>Your Sparks balance</span></div></div><p class="muted">${esc(moneyNote)}</p>` : `<p class="note">Monetization preview is off. Turn it on in Settings to try tips and paid videos. No card is charged.</p>`}
      <h3>Storage</h3><p class="muted">You are using ${a.storage.mineMb} MB of your ${a.storage.userQuotaMb} MB. WUNDERLAND TV as a whole: ${a.storage.usedMb} of ${a.storage.quotaMb} MB.</p></div>`;
  }

  function monetizeHTML() {
    const f = flag();
    const mine = WT.store.myVideos();
    if (!f.on) return `<p class="note">The Sparks preview is off, and WUNDERLAND MUSIC did not answer <code>/api/tv/bridge</code>. Nothing is charged. Enable the preview in Settings, or connect MUSIC when that route exists.</p>`;
    return `<p class="note">${f.connected ? (f.paymentsLive ? 'Connected to the MUSIC wallet.' : 'MUSIC wallet answered with paymentsLive off. Local preview prices still apply on this browser.') : 'Preview only. Prices are stored on this browser (or in demo data). They are not charged. WUNDERLAND MUSIC still owns the real Sparks wallet.'}</p>
      <p class="muted">Balance ${fmtCount(balance())} Sparks · <a href="${esc(musicOrigin())}/wallet">Open the Music wallet</a></p>
      <div class="table-wrap"><table class="table"><thead><tr><th>Video</th><th>Access</th><th>Sparks</th><th></th></tr></thead><tbody>
      ${mine.map((v) => { const d = decorate(v); return `<tr data-id="${esc(v.id)}"><td>${esc(d.title)}</td><td>${esc(d.access || 'free')}</td><td>${d.price || 0}</td><td><button class="btn sm" data-price>Set</button></td></tr>`; }).join('')}
      </tbody></table></div>`;
  }

  function gateHTML(v) {
    const d = decorate(v);
    const lock = lockOf(v);
    if (lock === 'upcoming') {
      const left = Math.max(0, d.premiereAt - Date.now());
      const hrs = Math.floor(left / 3600000);
      const mins = Math.floor((left % 3600000) / 60000);
      return `<div class="gate" data-testid="premiere-gate"><div class="glyph-lg" aria-hidden="true"></div><div class="eyebrow">Premiere</div><h2>${esc(d.title)}</h2><p>Opens in ${hrs}h ${mins}m. No charge — a premiere is a scheduled start.</p></div>`;
    }
    return `<div class="gate" data-testid="paid-gate"><div class="glyph-lg" aria-hidden="true"></div><div class="eyebrow">Paid video</div><h2>${esc(d.title)}</h2><p>${fmtCount(d.price)} Sparks to unlock. You have ${fmtCount(balance())}. ${flag().paymentsLive ? '' : 'This preview does not charge a card.'}</p><button class="btn solid" data-unlock>${icon('spark')} Unlock</button></div>`;
  }

  function playlistCollab(pl) {
    if (!pl || pl.system) return '';
    const members = (bag().members || {})[pl.id] || [];
    const names = members.map((m) => { const c = WT.store.getChannel(m.ch); return (c ? c.name : m.ch) + ' · ' + m.role; });
    return `<div class="collab-strip"><div class="label">Collaborators</div><p>${names.length ? esc(names.join('  ·  ')) : 'Only you, so far.'}</p>${pl.mine ? `<button class="btn line sm" data-p="invite">${icon('users')} Invite a channel</button>` : ''}</div>`;
  }

  function channelOptions(except) {
    return WT.store.allChannels().filter((c) => c.id !== except).map((c) => `<option value="${esc(c.id)}">${esc(c.name)}</option>`).join('');
  }

  WT.views.live = function (main, parts) {
    const id = parts[1];
    const shows = (bag().shows || []).slice();
    if (!id) {
      main.innerHTML = `<div class="page"><div class="hero-band"><div><div class="eyebrow">Live</div><h1>On <em>air.</em></h1><p>Co-hosted desks. The stage plays a video — there is no ingest server in this release.</p></div><a class="btn" href="#/collab">Collab requests</a></div>
        ${shows.length ? `<div class="show-list">${shows.map((s) => { const host = WT.store.getChannel(s.host); return `<a class="show-card" href="#/live/${esc(s.id)}" data-testid="live-card"><span class="live-dot">Live</span><h2>${esc(s.title)}</h2><p>${esc(host ? host.name : '')} · ${s.cohosts.length + 1} on stage · ${fmtCount(s.viewers)} watching</p></a>`; }).join('')}</div>` : WT.ui.empty({ title: 'No shows', em: 'yet.', text: 'When a channel goes live, the desk shows up here.' })}
        ${WT.footer()}</div>`;
      document.title = 'Live — WUNDERLAND TV';
      return;
    }
    const show = shows.find((s) => s.id === id);
    if (!show) { main.innerHTML = `<div class="page"><div class="empty"><div class="display">Show <em>ended.</em></div><a class="btn" href="#/live">All shows</a></div></div>`; return; }
    const v = WT.store.getVideo(show.videoId);
    const host = WT.store.getChannel(show.host);
    const cos = show.cohosts.map((cid) => WT.store.getChannel(cid)).filter(Boolean);
    const f = flag();
    main.innerHTML = `<div class="page live-page" data-testid="live-page"><div class="player-slot"></div>
      <div class="live-head"><span class="live-dot">Live</span><h1>${esc(show.title)}</h1><p>${fmtCount(show.viewers)} watching</p></div>
      <div class="live-grid"><div><div class="label">Stage</div><div class="cohost-row">${host ? `<a href="#/channel/${esc(host.id)}">${WT.ui.chHex(host, 48)}<span>${esc(host.name)} · host</span></a>` : ''}${cos.map((c) => `<a href="#/channel/${esc(c.id)}">${WT.ui.chHex(c, 48)}<span>${esc(c.name)} · co-host</span></a>`).join('')}</div>
        ${f.on ? `<div class="tip-box" data-testid="tip-box"><div class="label">Tip the desk</div><p data-testid="live-source">Balance ${fmtCount(balance())} Sparks. ${f.connected ? (f.paymentsLive ? 'Charged to your MUSIC wallet.' : 'MUSIC is connected. paymentsLive is off.') : 'Preview — nothing is charged.'}</p><p class="muted" data-testid="mux-note"></p><div class="tip-row">${[10, 50, 100, 250].map((n) => `<button class="btn" data-tip="${n}">${n}</button>`).join('')}</div></div>` : '<p class="note">Tipping is off until the Sparks preview or the MUSIC wallet answers.</p>'}
        <p class="muted" style="margin-top:16px"><a href="#/collab">Ask to co-host</a> · <a href="${esc(musicOrigin())}/live">Music live rooms</a></p></div>
        <aside class="tip-log"><div class="label">Recent tips</div>${(bag().tips || []).filter((t) => t.showId === show.id).slice(-8).reverse().map((t) => `<div class="tip-line"><b>${t.sparks}</b><span>${esc(t.from)}</span></div>`).join('') || '<p class="muted">No tips yet.</p>'}</aside></div>${WT.footer()}</div>`;
    const stage = v && !lockOf(v) ? v : null;
    function mountStage(src, note) {
      const slot = main.querySelector('.player-slot');
      const muxNote = main.querySelector('[data-testid="mux-note"]');
      if (muxNote) muxNote.textContent = note || '';
      if (!stage && !src) { slot.innerHTML = '<div class="gate"><p>The stage video is not available.</p></div>'; return; }
      const P = WT.player;
      if (!P.root || !slot.contains(P.root)) P.mount(slot);
      const clip = Object.assign({}, stage || { id: show.id, title: show.title, ch: show.host, thumb: '', duration: 0 }, src ? { url: src } : {});
      P.load(clip, { autoplay: true });
      P.nextProvider = () => null;
    }
    mountStage('', '');
    if (WT.bridge && WT.bridge.connected()) {
      const at = location.hash;
      WT.bridge.show(id).then((body) => {
        if (location.hash !== at) return;
        const remote = (body && body.show) || body || {};
        const play = L().pickPlayback(Object.assign({ fallbackUrl: stage && stage.url }, show, remote), WT.bridge.canNativeHls());
        const note = play.mode === 'mux' ? 'Playing the Mux stream.' : play.mode === 'mux-unsupported' ? 'Mux HLS is ready (' + play.playbackUrl + ') but this browser cannot play it natively. The stage file is playing instead.' : '';
        if (play.mode === 'mux') mountStage(play.src, note);
        else if (note) { const n = main.querySelector('[data-testid="mux-note"]'); if (n) n.textContent = note; }
      }).catch(() => {});
    }
    main.addEventListener('click', (e) => {
      const b = e.target.closest('[data-tip]'); if (!b) return;
      const amount = +b.dataset.tip;
      const finish = (r) => {
        if (!r || !r.ok) { WT.toast((r && r.error) || 'Tip failed'); return; }
        saveBag((s) => { s.sparks = r.balance; s.tips = (s.tips || []).concat([{ id: 'tip_' + Date.now().toString(36), showId: show.id, from: (WT.store.me() && WT.store.me().ch) || 'you', to: show.host, sparks: r.amount || amount, at: Date.now() }]); if (s.sparked != null) s.sparked = r.balance; });
        setBalance(r.balance);
        WT.toast('Sent ' + (r.amount || amount) + ' Sparks');
        WT.route();
      };
      if (WT.bridge && WT.bridge.connected()) {
        WT.bridge.tip({ sparks: amount, showId: show.id, to: show.host }).then((body) => finish({ ok: true, balance: body.balance, amount }), (err) => finish({ ok: false, error: err.message }));
        return;
      }
      finish(L().applyTip({ balance: balance(), amount }));
    });
    document.title = show.title + ' — WUNDERLAND TV';
    return () => { WT.player.nextProvider = null; };
  };

  WT.views.collab = function (main) {
    const me = WT.store.me();
    if (!me) { main.innerHTML = `<div class="page">${WT.ui.empty({ title: 'Sign', em: 'in.', text: 'Collab requests use your channel.', actions: '<button class="btn solid" data-signin>Sign in</button>' })}</div>`; return; }
    const b = bag();
    const reqs = b.requests || [];
    const mine = reqs.filter((r) => r.to === me.ch || r.from === me.ch);
    const chName = (id) => { const c = WT.store.getChannel(id); return c ? c.name : id; };
    main.innerHTML = `<div class="page" data-testid="collab-page"><div class="hero-band"><div><div class="eyebrow">Collab</div><h1>Make it <em>together.</em></h1><p data-testid="collab-source">${(WT.bridge && WT.bridge.connected()) ? 'Saved to your WUNDERLAND Account through MUSIC.' : 'Kept on this browser until MUSIC answers /api/tv/bridge/collab.'}</p></div></div>
      <section class="lib-sec"><div class="shelf-head"><h2>Requests</h2></div>
        ${mine.length ? mine.map((r) => `<div class="req" data-id="${esc(r.id)}"><div><b>${esc(chName(r.from))}</b> → ${esc(chName(r.to))} · ${esc(r.kind)} · ${esc(r.status)}</div><p class="muted">${esc(r.note || '')}</p>${r.status === 'pending' && r.to === me.ch ? `<div class="row"><button class="btn solid sm" data-acc="1">Accept</button><button class="btn sm" data-acc="0">Decline</button></div>` : ''}${r.status === 'pending' && r.from === me.ch ? `<button class="btn sm" data-acc="0">Cancel</button>` : ''}</div>`).join('') : '<p class="muted">No requests yet.</p>'}
      </section>
      <section class="lib-sec"><div class="shelf-head"><h2>New request</h2></div>
        <form class="collab-form" data-testid="collab-form"><label class="field"><span>Channel</span><select class="select" name="to">${channelOptions(me.ch)}</select></label>
        <label class="field"><span>Kind</span><select class="select" name="kind"><option value="live">Co-host a live show</option><option value="playlist">Edit a playlist together</option><option value="video">Collab on a video</option></select></label>
        <label class="field"><span>Note</span><input class="input" name="note" maxlength="280" placeholder="What should you make?"></label>
        <button class="btn solid" type="submit">Send request</button></form>
      </section>${WT.footer()}</div>`;
    main.querySelector('[data-testid="collab-form"]').onsubmit = (e) => {
      e.preventDefault();
      const fd = new FormData(e.target);
      const made = L().createRequest({ requests: bag().requests || [], from: me.ch, to: fd.get('to'), kind: fd.get('kind'), note: fd.get('note'), id: 'req_' + Date.now().toString(36), now: Date.now(), showId: fd.get('kind') === 'live' ? ((bag().shows || [])[0] && bag().shows[0].id) : null, playlistId: fd.get('kind') === 'playlist' ? ((WT.store.U().playlists[0] && WT.store.U().playlists[0].id) || null) : null });
      if (!made.ok) { WT.toast(made.error); return; }
      made.request.playlistId = fd.get('kind') === 'playlist' ? ((WT.store.U().playlists[0] && WT.store.U().playlists[0].id) || null) : null;
      saveBag((s) => { s.requests = (s.requests || []).concat([made.request]); });
      const after = () => { WT.toast('Request sent'); WT.route(); };
      if (WT.bridge && WT.bridge.connected()) WT.bridge.pushRequest(made.request).then(after, (err) => { WT.toast(err.message); after(); });
      else after();
    };
    main.addEventListener('click', (e) => {
      const btt = e.target.closest('[data-acc]'); if (!btt) return;
      const id = btt.closest('.req').dataset.id;
      const res = L().respondRequest({ requests: bag().requests || [], id, accept: btt.dataset.acc === '1', actor: me.ch });
      if (!res.ok) { WT.toast(res.error); return; }
      const applied = L().applyAccepted(res.request, bag().shows || [], bag().members || {});
      saveBag((s) => { s.requests = res.requests; s.shows = applied.shows; s.members = applied.members; });
      const after = () => { WT.toast(res.request.status === 'accepted' ? 'Collab accepted' : 'Request updated'); WT.route(); };
      if (WT.bridge && WT.bridge.connected()) WT.bridge.respond(id, btt.dataset.acc === '1').then(after, (err) => { WT.toast(err.message); after(); });
      else after();
    });
    document.title = 'Collab — WUNDERLAND TV';
  };

  WT.views.downloads = function (main) {
    const items = loadLedger().downloads || [];
    main.innerHTML = `<div class="page" data-testid="downloads-page"><div class="hero-band"><div><div class="eyebrow">Offline</div><h1>Saved <em>videos.</em></h1><p>Downloads stay in this browser. They play with no network when the file was stored. ${esc(L().downloadCors(location.origin, 'https://music.wunderland.gg/api/tv/media/v/example').note)}</p></div></div>
      ${items.length ? `<div class="dl-list">${items.map((d) => `<div class="dl-row" data-id="${esc(d.id)}"><div><b>${esc(d.title)}</b><small>${fmtCount(d.bytes || 0)} bytes · ${new Date(d.at).toLocaleDateString()}</small></div><a class="btn sm" href="#/watch/${esc(d.id)}">Play</a><button class="btn sm" data-rm>Remove</button></div>`).join('')}</div>` : WT.ui.empty({ compact: true, title: 'Nothing', em: 'saved.', text: 'Use Download on a video. Sample films save when the host allows it; your own uploads need the TV server.' })}
      ${WT.footer()}</div>`;
    main.addEventListener('click', async (e) => {
      const b = e.target.closest('[data-rm]'); if (!b) return;
      const id = b.closest('.dl-row').dataset.id;
      await forgetDownload(id);
      WT.toast('Removed from this device');
      WT.route();
    });
    document.title = 'Downloads — WUNDERLAND TV';
  };

  const CHANGELOG = [
    { version: '3.2.0', date: '2026-12-11', title: 'Discovery and community', points: [
      'Wrapped recap with a shareable link, for viewers and for your channel.',
      'Radio stations seeded from a video, with a WUNDERLAND MUSIC track in the same queue.',
      'Fan club tiers. Members-only videos stay locked until you join. Sparks move when the MUSIC wallet answers.',
      'Events and premieres with RSVP, and an in-app reminder in the hour before. Web push stays off until MUSIC sends a key.',
      'Schedule a video off Home, and save a clip as a start and end.',
      'Search filters for genre and mood, plus a MUSIC link that remains if that site is down.',
    ] },
    { version: '3.1.0', date: '2026-12-11', title: 'Connected', points: [
      'Sparks tips, paid videos and premieres use the WUNDERLAND MUSIC wallet when /api/tv/bridge answers. If it does not, the 3.0 preview stays and nothing is charged.',
      'Collab requests, shared playlists and co-hosted shows sync to the account when MUSIC accepts them, and stay on this browser otherwise.',
      'A co-hosted show plays the Mux playback URL when the browser can. Otherwise the stage file plays and the Mux URL is shown.',
      'Offline downloads document the CORS header the video host must send. Same-origin files still save.',
      'Capacitor store icons, splash, and signing placeholders for the owner’s Apple and Google accounts.',
    ] },
    { version: '3.0.0', date: '2026-12-11', title: 'The video desk', points: [
      'Installable PWA with an app-like mobile layout, offline downloads of saved videos, picture-in-picture and Media Session controls. A Capacitor scaffold documents a native wrapper.',
      'Home feed rows: Continue watching, Because you watched, and new uploads from channels you follow.',
      'Studio analytics: views and watch time over 28 days, audience sources, top videos, and Sparks earnings when the preview is on.',
      'Monetization preview: tip a live desk and unlock paid or premiere videos with Sparks. No payment processor is connected in TV. Real Sparks stay on WUNDERLAND MUSIC.',
      'Deep links both ways with WUNDERLAND MUSIC, including Listen on WUNDERLAND MUSIC for music videos. The link remains if Music is down.',
      'Collab: shared playlists, co-hosted live desks, and creator-to-creator requests.',
      'Nothing-style pass: dot-matrix display type, monochrome with a red accent, glyph marks, a dark-mode toggle that can follow the system, and a cleaner player.',
    ] },
    { version: '2.0.0', date: '2026-11-01', title: 'Shared account and Snips', points: ['Sign in with the WUNDERLAND Account used by Music.', 'Snips feed, sounds, and Studio analytics for the last 28 days of views.', 'Video data moved to the TV API on the Music server.'] },
  ];
  WT.views.changelog = function (main) {
    main.innerHTML = `<div class="page changelog" data-testid="changelog"><div class="eyebrow">WUNDERLAND TV</div><h1 class="page-title">Change<em>log.</em></h1><p class="muted">Version ${esc(L().VERSION)}</p>
      ${CHANGELOG.map((e) => `<article class="cl-entry"><div class="label">${esc(e.date)} · ${esc(e.version)}</div><h2>${esc(e.title)}</h2><ul>${e.points.map((p) => `<li>${esc(p)}</li>`).join('')}</ul></article>`).join('')}
      ${WT.footer()}</div>`;
    document.title = 'Changelog — WUNDERLAND TV';
  };

  function openDB() {
    return new Promise((resolve, reject) => {
      const r = indexedDB.open('wt-offline', 1);
      r.onupgradeneeded = () => { r.result.createObjectStore('files'); };
      r.onsuccess = () => resolve(r.result);
      r.onerror = () => reject(r.error);
    });
  }
  const memUrl = {};
  async function rememberDownloads() {
    try {
      const db = await openDB();
      const tx = db.transaction('files', 'readonly');
      const store = tx.objectStore('files');
      const keys = await new Promise((res, rej) => { const q = store.getAllKeys(); q.onsuccess = () => res(q.result || []); q.onerror = () => rej(q.error); });
      await Promise.all(keys.map(async (id) => {
        const blob = await new Promise((res) => { const q = store.get(id); q.onsuccess = () => res(q.result); q.onerror = () => res(null); });
        if (blob && !memUrl[id]) memUrl[id] = URL.createObjectURL(blob);
      }));
    } catch (e) { /* private mode */ }
  }
  async function saveDownload(v) {
    const res = await fetch(v.url, { mode: 'cors' });
    if (!res.ok) throw new Error('Could not download this video (' + res.status + ').');
    const blob = await res.blob();
    const db = await openDB();
    await new Promise((resolve, reject) => {
      const tx = db.transaction('files', 'readwrite');
      tx.objectStore('files').put(blob, v.id);
      tx.oncomplete = () => resolve();
      tx.onerror = () => reject(tx.error);
    });
    if (memUrl[v.id]) URL.revokeObjectURL(memUrl[v.id]);
    memUrl[v.id] = URL.createObjectURL(blob);
    try {
      const cache = await caches.open('wt-media-3.1.0');
      await cache.put(v.url, new Response(blob.slice(0), { headers: { 'Content-Type': blob.type || 'video/mp4' } }));
    } catch (e) { /* cache optional */ }
    updateLedger((s) => {
      s.downloads = (s.downloads || []).filter((d) => d.id !== v.id).concat([{ id: v.id, title: v.title, at: Date.now(), bytes: blob.size }]);
      return s;
    });
    return blob.size;
  }
  async function forgetDownload(id) {
    try {
      const db = await openDB();
      await new Promise((resolve) => { const tx = db.transaction('files', 'readwrite'); tx.objectStore('files').delete(id); tx.oncomplete = resolve; tx.onerror = resolve; });
    } catch (e) { /* ignore */ }
    if (memUrl[id]) { URL.revokeObjectURL(memUrl[id]); delete memUrl[id]; }
    updateLedger((s) => { s.downloads = (s.downloads || []).filter((d) => d.id !== id); return s; });
  }

  let musicProbe = null;
  function probeMusic() {
    if (musicProbe) return musicProbe;
    const origin = musicOrigin();
    const ctrl = new AbortController();
    const timer = setTimeout(() => ctrl.abort(), 2500);
    musicProbe = fetch(origin + '/', { mode: 'no-cors', signal: ctrl.signal }).then(() => ({ ok: true })).catch(() => ({ ok: false, error: 'unreachable' })).finally(() => clearTimeout(timer));
    return musicProbe;
  }

  function bindMedia(video, meta) {
    if (!('mediaSession' in navigator) || !meta) return;
    try {
      navigator.mediaSession.metadata = new MediaMetadata({
        title: meta.title || 'WUNDERLAND TV',
        artist: meta.artist || 'WUNDERLAND TV',
        album: 'WUNDERLAND TV',
        artwork: [{ src: '/assets/apple-touch-icon.png', sizes: '180x180', type: 'image/png' }],
      });
      const act = (name, fn) => { try { navigator.mediaSession.setActionHandler(name, fn); } catch (e) { /* unsupported */ } };
      act('play', () => video.play());
      act('pause', () => video.pause());
      act('seekbackward', () => { video.currentTime = Math.max(0, video.currentTime - 10); });
      act('seekforward', () => { video.currentTime = Math.min(video.duration || 0, video.currentTime + 10); });
      act('previoustrack', () => { const b = document.querySelector('.wp-prev'); if (b) b.click(); });
      act('nexttrack', () => { const b = document.querySelector('.wp-next'); if (b) b.click(); });
      navigator.mediaSession.playbackState = video.paused ? 'paused' : 'playing';
    } catch (e) { /* ignore */ }
  }

  function wireWatch(main, v) {
    const d = decorate(v);
    const info = main.querySelector('.w-info');
    if (!info || info.querySelector('.v3-extras')) return;
    const row = document.createElement('div');
    row.className = 'v3-extras';
    const music = L().isMusicVideo(d);
    const href = listenHref(d);
    row.innerHTML = `${d.access === 'paid' ? '<span class="pill">Paid</span>' : ''}${d.access === 'premiere' ? '<span class="pill">Premiere</span>' : ''}<button class="btn" data-dl>${icon('download')} Download</button>${music ? `<a class="btn music-link" data-testid="music-link" href="${esc(href)}" target="_blank" rel="noopener">${icon('note')} Listen on WUNDERLAND MUSIC</a><p class="music-note muted" hidden></p>` : ''}`;
    const actions = info.querySelector('.w-row');
    (actions || info).insertAdjacentElement('afterend', row);
    const dl = row.querySelector('[data-dl]');
    if (dl) dl.onclick = async () => {
      dl.disabled = true;
      try { const n = await saveDownload(d); WT.toast('Saved for offline (' + fmtCount(n) + ' bytes)'); }
      catch (e) { WT.toast(e.message || 'This video cannot be saved from here. The host did not allow a download.'); }
      dl.disabled = false;
    };
    if (music) {
      const note = row.querySelector('.music-note');
      probeMusic().then((p) => { const t = L().musicNote(p); if (t && note) { note.hidden = false; note.textContent = t; } });
    }
  }

  function installTabs() {
    if (document.querySelector('.tabbar')) return;
    const nav = document.createElement('nav');
    nav.className = 'tabbar';
    nav.setAttribute('aria-label', 'Mobile');
    nav.innerHTML = `<a href="#/" data-tab="home">${icon('home')}<span>Home</span></a><a href="#/snips" data-tab="snips">${icon('shorts')}<span>Snips</span></a><a href="#/live" data-tab="live">${icon('spark')}<span>Live</span></a><a href="#/library" data-tab="library">${icon('library')}<span>You</span></a><a href="#/studio" data-tab="studio">${icon('studio')}<span>Studio</span></a>`;
    document.body.appendChild(nav);
  }
  function markTabs() {
    const h = location.hash || '#/';
    document.querySelectorAll('.tabbar a').forEach((a) => {
      const tab = a.dataset.tab;
      const on = tab === 'home' ? (h === '#/' || h === '#' || h.startsWith('#/home')) : h.startsWith('#/' + (tab === 'library' ? 'library' : tab));
      a.classList.toggle('on', on);
    });
  }

  let deferredInstall = null;
  window.addEventListener('beforeinstallprompt', (e) => { e.preventDefault(); deferredInstall = e; });

  function settingsExtra() {
    const f = flag();
    const s = WT.store.S.settings;
    return `<section class="set-sec"><div><h3>Version</h3><p>WUNDERLAND TV ${esc(L().VERSION)}. The changelog lists what this release adds.</p></div><div><div class="set-row"><span>3.0.0</span><a class="btn sm" href="#/changelog">Changelog</a></div>
      <div class="set-row"><span>Install the app<small>Add WUNDERLAND TV to your home screen. It works offline for saved videos.</small></span><button class="btn sm" data-x="install">Install</button></div>
      <div class="set-row"><span>Saved videos</span><a class="btn sm" href="#/downloads">Downloads</a></div></div></section>
      <section class="set-sec"><div><h3>WUNDERLAND MUSIC</h3><p>Same account, separate library. Music links keep working when that site is down — they simply wait.</p></div><div><div class="set-row"><span>Open Music</span><a class="btn sm" href="${esc(musicOrigin())}" target="_blank" rel="noopener">music.wunderland.gg</a></div></div></section>
      <section class="set-sec"><div><h3>Sparks preview</h3><p>TV has no card processor. This switch turns on tipping and paid videos with a local Sparks balance. Set WT_MONETIZATION=1 in localStorage to keep it on. Real Sparks are bought on Music.</p></div><div>
        <div class="set-row"><span>Wallet<small>${f.connected ? (f.paymentsLive ? 'MUSIC wallet, payments live.' : 'MUSIC answered. paymentsLive is off.') : 'MUSIC bridge is offline. Preview is local.'}</small></span><input type="checkbox" class="switch" data-preview ${f.on ? 'checked' : ''} ${f.connected ? 'disabled' : ''}></div>
        <div class="set-row"><span>Appearance follows the system when set to Match device. The top-bar glyph toggles Pearl and Graphite.</span><span class="muted">${esc(s.theme)}</span></div>
      </div></section>`;
  }

  function studioTabs(tab) {
    return `<a href="#/studio?tab=monetize" class="${tab === 'monetize' ? 'on' : ''}">Monetize</a><a href="#/collab">Collab</a>`;
  }

    function applyRemoteCollab(body) {
      const merged = L().mergeCollab(bag(), body);
      if (merged.source !== 'music') return;
      saveBag((s) => { s.requests = merged.requests; s.members = merged.members; s.shows = merged.shows; });
    }
    function seedDemoLedger() {
    if (!WT.demo || !WT.demo.active || !WT.demo.state) return;
    const s = WT.demo.state;
    const cur = loadLedger();
    if (cur.seeded) return;
    saveLedger(Object.assign(blank(), { seeded: true, sources: s.sources, watch: s.watch, tips: s.tips, unlocks: s.unlocks, owned: s.owned, requests: s.requests, members: s.members, shows: s.shows, preview: true, sparked: s.sparks }));
  }

  function onRoute(view) {
    markTabs();
    const meta = document.querySelector('meta[name="theme-color"]');
    if (meta) meta.setAttribute('content', document.documentElement.dataset.theme === 'graphite' ? '#0e0e0e' : '#f3f3f1');
    if (view === 'watch' || view === 'live') return;
  }
  function onBoot() {
    seedDemoLedger();
    if (WT.bridge) WT.bridge.probe().then(() => { if (WT.bridge.connected()) WT.bridge.pullCollab().then(applyRemoteCollab).catch(() => {}); }).catch(() => {});
    installTabs();
    markTabs();
    rememberDownloads();
    if ('serviceWorker' in navigator) navigator.serviceWorker.register('/sw.js').catch(() => {});
    if (WT.demo && WT.demo.active) {
      const bar = document.createElement('div');
      bar.className = 'demo-bar';
      bar.innerHTML = `<span>Demo · local catalog · Sparks preview does not charge</span><a href="#/changelog">3.0.0</a>`;
      document.body.appendChild(bar);
      document.body.classList.add('has-demo');
    }
    const landing = L().classifyLanding({ hash: location.hash, referrer: document.referrer, musicHost: musicOrigin() });
    const led = loadLedger();
    if (!led.landing) updateLedger((s) => { s.sources = L().bumpSource(s.sources, landing); s.landing = true; return s; });
    probeMusic().catch(() => {});
  }

  document.addEventListener('change', (e) => {
    if (!e.target.matches('[data-preview]')) return;
    const on = e.target.checked;
    try { localStorage.setItem('WT_MONETIZATION', on ? '1' : '0'); } catch (err) { /* ignore */ }
    if (WT.demo && WT.demo.active) WT.demo.setPreview(on);
    else updateLedger((s) => { s.preview = on; if (on && !s.sparked) s.sparked = 200; return s; });
    WT.toast(on ? 'Sparks preview on' : 'Sparks preview off');
  });
  document.addEventListener('click', async (e) => {
    if (e.target.closest('[data-x="install"]')) {
      if (deferredInstall) { deferredInstall.prompt(); deferredInstall = null; return; }
      WT.toast('Use the browser menu: Add to Home Screen. On desktop, install from the address bar.');
    }
    const inv = e.target.closest('[data-p="invite"]');
    if (inv) {
      const me = WT.store.me(); if (!me) return;
      const m = WT.ui.modal('Invite a collaborator', `<label class="field"><span>Channel</span><select class="select" data-to>${channelOptions(me.ch)}</select></label><p class="muted">They can edit this playlist on this browser. The TV server still only lets the owner write until collab tables exist.</p>`, { foot: '<button class="btn ghost" data-close>Cancel</button><button class="btn solid" data-ok>Invite</button>' });
      m.q('[data-ok]').onclick = () => {
        const to = m.q('[data-to]').value;
        const id = (location.hash.split('/')[2] || '').split('?')[0];
        saveBag((s) => { s.members = s.members || {}; const arr = s.members[id] || []; if (!arr.some((x) => x.ch === to)) arr.push({ ch: to, role: 'editor', status: 'active' }); s.members[id] = arr; });
        m.close(); WT.toast('Collaborator added'); WT.route();
      };
    }
  });

  WT.v3 = {
    onBoot, onRoute, analyticsHTML, monetizeHTML, gateHTML, playlistCollab, settingsExtra, studioTabs, lockOf, decorate, wireWatch, bindMedia,
    offlineSrc(id) { return memUrl[id] || ''; },
    addWatch(id, seconds) {
      const day = L().dayKey(Date.now());
      const capped = Math.min(15, Math.max(0, seconds));
      if (WT.demo && WT.demo.active && WT.demo.state) {
        WT.demo.state.watch = L().addWatchSeconds(WT.demo.state.watch, id, day, capped);
        try { sessionStorage.setItem('wt.demo.session', JSON.stringify(WT.demo.state)); } catch (e) { /* ignore */ }
        return;
      }
      updateLedger((s) => { s.watch = L().addWatchSeconds(s.watch, id, day, capped); return s; });
    },
    unlock(v) {
      const d = decorate(v);
      if (WT.bridge && WT.bridge.connected()) {
        return WT.bridge.unlock({ videoId: d.id, sparks: d.price || 0 }).then((body) => {
          const bal = body.balance != null ? body.balance : balance();
          saveBag((s) => { s.sparks = bal; s.sparked = bal; s.owned = Array.from(new Set((s.owned || []).concat([d.id]))); });
          setBalance(bal);
          return { ok: true, balance: bal };
        }).catch((e) => {
          const mismatch = e && e.status === 409 ? L().unlockMismatch(e.data, e.message) : null;
          if (mismatch) {
            saveLedger((() => { const s = loadLedger(); s.overlay = s.overlay || {}; s.overlay[d.id] = Object.assign({}, s.overlay[d.id], { price: mismatch.price, access: 'paid' }); saveLedger(s); return s; })());
            return { ok: false, error: mismatch.message, price: mismatch.price };
          }
          return { ok: false, error: e.message };
        });
      }
      const r = L().applyUnlock({ balance: balance(), price: d.price, owned: ownedSet().has(d.id) });
      if (!r.ok) return r;
      saveBag((s) => {
        s.sparks = r.balance; s.sparked = r.balance;
        s.owned = Array.from(new Set((s.owned || []).concat([d.id])));
        if (r.amount) s.unlocks = (s.unlocks || []).concat([{ id: 'un_' + Date.now().toString(36), videoId: d.id, sparks: r.amount, at: Date.now() }]);
      });
      setBalance(r.balance);
      return r;
    },
    glyphHTML(n) {
      n = n || 5;
      let dots = '';
      for (let i = 0; i < n * n; i++) dots += `<i class="${(i % 3 === 0 || i === 12) ? 'on' : ''}"></i>`;
      return `<span class="glyph" style="--n:${n}" aria-hidden="true">${dots}</span>`;
    },
  };
  WT.glyph = (n) => WT.v3.glyphHTML(n);
})(window.WT);
