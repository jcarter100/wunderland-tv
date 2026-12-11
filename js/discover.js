/* WUNDERLAND TV 3.2: Wrapped, radio, fan club, events, alerts, clips, search filters.
   MUSIC routes are optional. Missing responses stay on this browser. */
(function (factory) {
  const api = factory();
  if (typeof module === 'object' && module.exports) module.exports = api;
  if (typeof window === 'undefined') return;
  const WT = window.WT = window.WT || {};
  WT.discoverLogic = api;
  wire(WT, api);
})(function () {
  const GENRES = ['All', 'Cinema', 'Music', 'Nature', 'Sci-Fi', 'Archive', 'Animation'];
  const MOODS = ['All', 'night', 'focus', 'bright', 'calm'];
  const TIERS = [{ id: 'desk', name: 'Desk', sparks: 100 }, { id: 'signal', name: 'Signal', sparks: 400 }];

  function moodOf(v) {
    const blob = ((v && v.title) || '') + ' ' + ((v && v.tags) || []).join(' ') + ' ' + ((v && v.cat) || '');
    const s = blob.toLowerCase();
    if (/signal|night|paid|sci-fi|premiere/.test(s)) return 'night';
    if (/archive|focus/.test(s)) return 'focus';
    if (/nature|field|calm/.test(s)) return 'calm';
    return 'bright';
  }

  function buildWrapped({ history, videos, mineVideos, year }) {
    const byId = new Map((videos || []).map((v) => [v.id, v]));
    const rows = (history || []).filter((h) => new Date(h.t).getUTCFullYear() === year);
    let seconds = 0;
    const channels = {};
    rows.forEach((h) => {
      const v = byId.get(h.id);
      if (!v) return;
      seconds += Math.max(0, Math.min(h.pos || 0, h.dur || v.duration || 0));
      channels[v.ch] = (channels[v.ch] || 0) + 1;
    });
    const topChannel = Object.entries(channels).sort((a, b) => b[1] - a[1])[0];
    const topVideo = rows.map((h) => byId.get(h.id)).filter(Boolean).sort((a, b) => b.views - a.views)[0];
    return {
      year,
      minutes: Math.round(seconds / 60),
      titles: rows.length,
      topChannel: topChannel ? topChannel[0] : '',
      topVideo: topVideo ? topVideo.title : '',
      creatorViews: (mineVideos || []).reduce((s, v) => s + (v.views || 0), 0),
      creatorTitles: (mineVideos || []).length,
    };
  }

  function buildStation(seed, videos, tracks) {
    const rest = (videos || []).filter((v) => v && seed && v.id !== seed.id && !v.short && v.visibility !== 'private');
    const tags = new Set((seed && seed.tags) || []);
    const ranked = rest.map((v) => {
      let s = 0;
      if (v.ch === seed.ch) s += 3;
      if (v.cat === seed.cat) s += 2;
      if (moodOf(v) === moodOf(seed)) s += 2;
      s += (v.tags || []).filter((t) => tags.has(t)).length;
      return { v, s };
    }).filter((x) => x.s > 0).sort((a, b) => b.s - a.s).map((x) => x.v);
    return {
      id: 'st_' + (seed ? seed.id : 'x'),
      title: seed ? 'Station · ' + seed.title : 'Station',
      queue: seed ? [seed].concat(ranked).slice(0, 8) : ranked.slice(0, 8),
      music: (tracks || []).map((t) => ({ kind: 'track', title: t.title, artist: t.artist || '', href: t.href })),
    };
  }

  function filterCatalog(videos, query) {
    const q = (query && query.q || '').trim().toLowerCase();
    const genre = query && query.genre;
    const mood = query && query.mood;
    const words = q ? q.split(/\s+/).filter(Boolean) : [];
    return (videos || []).filter((v) => {
      if (genre && genre !== 'All' && v.cat !== genre) return false;
      if (mood && mood !== 'All' && moodOf(v) !== mood) return false;
      if (!words.length) return true;
      const hay = (v.title + ' ' + (v.desc || '') + ' ' + (v.tags || []).join(' ') + ' ' + (v.cat || '')).toLowerCase();
      return words.every((w) => hay.includes(w));
    });
  }

  function memberActive(member, now) {
    if (!member) return false;
    if (typeof member === 'string') return true;
    if (!member.tier) return false;
    return member.until == null || member.until > (now || Date.now());
  }

  function membershipGate(video, memberships, now) {
    if (!video || video.access !== 'members') return null;
    return memberActive((memberships || {})[video.ch], now) ? null : 'members';
  }

  function joinClub({ balance, price, already }) {
    price = Math.round(Number(price) || 0);
    if (already) return { ok: true, balance, amount: 0 };
    if (price < 10) return { ok: false, error: 'Minimum club price is 10 Sparks.' };
    if ((balance || 0) < price) return { ok: false, error: 'Not enough Sparks for this club.' };
    return { ok: true, balance: balance - price, amount: price };
  }

  function normalizeWrapped(body) {
    if (!body || body.ok === false) return null;
    return {
      year: body.year,
      minutes: body.minutes || 0,
      titles: body.titles || 0,
      topChannel: body.topChannel || '',
      topVideo: body.topVideo || '',
      creatorViews: body.creatorViews || 0,
      creatorTitles: body.creatorTitles || 0,
      monthly: body.monthly || null,
      source: 'music',
    };
  }

  function normalizeSearch(body) {
    if (!body || body.ok === false) return { tracks: [], videos: [] };
    return { tracks: body.tracks || [], videos: body.videos || [] };
  }

  function rsvp(events, id, on) {
    return (events || []).map((e) => e.id === id ? Object.assign({}, e, { rsvp: !!on }) : e);
  }

  function dueReminders(events, now) {
    return (events || []).filter((e) => e.rsvp && e.at && e.at > now && e.at - now <= 3600000);
  }

  function makeClip(video, start, end, title) {
    if (!video) return { ok: false, error: 'Pick a video.' };
    const s = Math.max(0, Math.round(Number(start) || 0));
    let e = Math.round(Number(end) || 0);
    if (e <= s) e = s + 15;
    return { ok: true, clip: { id: 'clip_' + video.id + '_' + s, videoId: video.id, start: s, end: e, title: title || (video.title + ' clip') } };
  }

  function isScheduled(publishAt, now) { return !!(publishAt && publishAt > now); }

  return { GENRES, MOODS, TIERS, moodOf, buildWrapped, buildStation, filterCatalog, membershipGate, memberActive, joinClub, rsvp, dueReminders, makeClip, isScheduled, normalizeWrapped, normalizeSearch };
});

function wire(WT, D) {
  const KEY = 'wunderlandtv.discover';
  const { esc, icon, fmtCount } = WT.u;
  function load() {
    const blank = { memberships: {}, events: null, clips: [], schedule: {}, alerts: [] };
    try { return Object.assign(blank, JSON.parse(localStorage.getItem(KEY) || '{}')); } catch (e) { return blank; }
  }
  function save(s) { try { localStorage.setItem(KEY, JSON.stringify(s)); } catch (e) { /* ignore */ } }
  function events() {
    const s = load();
    if (s.events) return s.events;
    const now = Date.now();
    return [
      { id: 'ev_red', title: 'Premiere: Red hour', at: now + 3 * 86400000, videoId: 'v_prem', rsvp: false },
      { id: 'ev_night', title: 'Night Signal desk', at: now + 2 * 3600000, videoId: 'v_tears', rsvp: true },
    ];
  }

  WT.discover = {
    gate(v) { return D.membershipGate(v, load().memberships, Date.now()); },
    isScheduled(v) { const at = load().schedule[v.id]; return D.isScheduled(at, Date.now()); },
    attachSearch(main, q) {
      if (!WT.bridge || !WT.bridge.connected()) return;
      WT.bridge.search({ q: q.get('q') || '', genre: q.get('genre') || '', mood: q.get('mood') || '' }).then((body) => {
        const parsed = D.normalizeSearch(body);
        if (!parsed.tracks.length) return;
        const page = main.querySelector('.page');
        if (!page || page.querySelector('[data-testid="music-search"]')) return;
        const origin = WT.logic.musicOrigin('', location.hostname);
        const items = parsed.tracks.map((t) => {
          const href = t.href || t.url || WT.logic.musicListenUrl(origin, { q: t.title || t.name || '', isrc: t.isrc || '' });
          const label = t.title || t.name || 'Track';
          const who = t.artist || t.displayName || '';
          return `<li><a href="${esc(href)}" target="_blank" rel="noopener">${esc(label)}</a>${who ? ' · ' + esc(who) : ''}</li>`;
        }).join('');
        page.insertAdjacentHTML('beforeend', `<section data-testid="music-search"><h2>On WUNDERLAND MUSIC</h2><ul>${items}</ul></section>`);
      }).catch(() => {});
    },
    stationFor(v) {
      const tracks = [{ title: (v.musicQuery || v.title), artist: 'WUNDERLAND MUSIC', href: WT.logic.musicListenUrl(WT.logic.musicOrigin('', location.hostname), { q: v.musicQuery || v.title }) }];
      return D.buildStation(v, WT.store.allVideos({ feed: true }), tracks);
    },
  };

  function paintWrapped(main, card) {
    const ch = card.topChannel && WT.store.getChannel(card.topChannel);
    const name = ch ? ch.name : (card.topChannel || '—');
    main.innerHTML = `<div class="page" data-testid="wrapped"><div class="eyebrow">Wrapped ${esc(String(card.year))}</div><div class="wrap-card"><h1>${esc(String(card.minutes))} <em>minutes.</em></h1><p>${card.titles} titles · top channel ${esc(name)}</p><p>Top video ${esc(card.topVideo || '—')}</p><p class="muted">Creator views on your channel: ${fmtCount(card.creatorViews)} across ${card.creatorTitles} titles.</p><button class="btn solid" data-share>Copy share link</button></div><p class="muted">${card.source === 'music' ? 'From your WUNDERLAND Account, so it follows you across devices.' : 'This browser’s watch history. It switches to your account when MUSIC answers /api/tv/bridge/wrapped.'}</p>${WT.footer()}</div>`;
    main.querySelector('[data-share]').onclick = () => {
      const url = WT.shareURL('#/wrapped');
      if (navigator.clipboard) navigator.clipboard.writeText(url).catch(() => {});
      WT.toast('Wrapped link copied');
    };
    document.title = 'Wrapped — WUNDERLAND TV';
  }
  WT.views.wrapped = function (main) {
    const year = new Date().getUTCFullYear();
    const local = D.buildWrapped({ history: (WT.store.U() || {}).history || [], videos: WT.store.allVideos({ feed: true }), mineVideos: WT.store.myVideos(), year });
    paintWrapped(main, local);
    if (WT.bridge && WT.bridge.connected()) {
      const at = location.hash;
      WT.bridge.wrapped().then((body) => {
        if (location.hash !== at) return;
        const remote = D.normalizeWrapped(body);
        if (remote) paintWrapped(main, remote);
      }).catch(() => {});
    }
  };

  WT.views.radio = function (main, parts) {
    const id = parts[1] || 'v_tears';
    const seed = WT.store.getVideo(id) || WT.store.allVideos({ feed: true }).find((v) => !v.short);
    if (!seed) { main.innerHTML = `<div class="page">${WT.ui.empty({ title: 'No station', em: 'yet.', text: 'Play a video to seed a station.' })}</div>`; return; }
    const station = WT.discover.stationFor(seed);
    main.innerHTML = `<div class="page" data-testid="radio"><div class="hero-band"><div><div class="eyebrow">Radio</div><h1>${esc(station.title)}</h1><p>Videos from this desk, then a track on WUNDERLAND MUSIC. The music link stays even if MUSIC is down.</p></div><a class="btn solid" href="#/watch/${esc(seed.id)}?station=1">Play station</a></div>
      <div class="grid">${station.queue.map((v, i) => WT.ui.card(v, i)).join('')}</div>
      <h2>On MUSIC</h2><ul>${station.music.map((t) => `<li><a href="${esc(t.href)}" target="_blank" rel="noopener">${esc(t.title)}</a></li>`).join('')}</ul>${WT.footer()}</div>`;
    document.title = 'Radio — WUNDERLAND TV';
  };

  WT.views.club = function (main, parts) {
    const id = parts[1] || ((WT.store.me() && WT.store.me().ch) || 'ch_ada');
    const ch = WT.store.getChannel(id);
    if (!ch) { main.innerHTML = `<div class="page"><div class="empty"><div class="display">No <em>club.</em></div></div></div>`; return; }
    const member = load().memberships[id];
    const tierName = member && (member.tier || member);
    main.innerHTML = `<div class="page" data-testid="club"><div class="eyebrow">Fan club</div><h1>${esc(ch.name)}</h1><p>${tierName ? 'You are in ' + esc(tierName) + (member.until ? ' until ' + new Date(member.until).toLocaleDateString() : '') + '.' : 'Members-only videos stay locked until you join. A club is at least 10 Sparks. The MUSIC wallet is charged when it answers; otherwise this browser previews the join.'}</p>
      <div class="stats">${D.TIERS.map((t) => `<div><b>${t.sparks}</b><span>${esc(t.name)}</span><button class="btn sm" data-tier="${esc(t.id)}" data-price="${t.sparks}">${tierName === t.id ? 'Joined' : 'Join'}</button></div>`).join('')}</div>${WT.footer()}</div>`;
    main.addEventListener('click', (e) => {
      const b = e.target.closest('[data-tier]'); if (!b) return;
      const price = +b.dataset.price;
      const go = (bal, mem) => {
        const s = load();
        s.memberships[id] = mem || { tier: b.dataset.tier, channel: id, until: Date.now() + 30 * 86400000 };
        save(s);
        if (WT.demo && WT.demo.active && WT.demo.state) WT.demo.state.sparks = bal;
        WT.toast('Joined ' + (s.memberships[id].tier || b.dataset.tier));
        WT.route();
      };
      if (WT.bridge && WT.bridge.connected()) {
        WT.bridge.joinClub({ channel: id, tier: b.dataset.tier, sparks: price }).then((body) => go(body.balance, body.member), (err) => WT.toast(err.message));
        return;
      }
      const r = D.joinClub({ balance: (WT.demo && WT.demo.state && WT.demo.state.sparks) || 0, price, already: tierName === b.dataset.tier });
      if (!r.ok) { WT.toast(r.error); return; }
      if (WT.demo && WT.demo.state) WT.demo.state.sparks = r.balance;
      go(r.balance);
    });
    document.title = 'Club — WUNDERLAND TV';
  };

  function paintEvents(main, list) {
    main.innerHTML = `<div class="page" data-testid="events"><div class="eyebrow">Events</div><h1>Premieres and <em>desks.</em></h1><p>RSVP keeps a reminder in Alerts for the hour before. Web push is used only when MUSIC sends a key.</p>
      ${list.map((e) => `<div class="req" data-id="${esc(e.id)}"><b>${esc(e.title)}</b><p class="muted">${new Date(e.at).toLocaleString()} · ${e.rsvp ? 'Going' : 'Not going'}</p><button class="btn sm" data-rsvp="${e.rsvp ? '0' : '1'}">${e.rsvp ? 'Cancel RSVP' : 'RSVP'}</button> <a class="btn sm" href="#/watch/${esc(e.videoId)}">Video</a></div>`).join('')}
      ${WT.footer()}</div>`;
    if (main.dataset.bound) return;
    main.dataset.bound = '1';
    main.addEventListener('click', (e) => {
      const b = e.target.closest('[data-rsvp]'); if (!b) return;
      const id = b.closest('.req').dataset.id;
      const next = D.rsvp(events(), id, b.dataset.rsvp === '1');
      const s = load(); s.events = next; save(s);
      if (WT.bridge && WT.bridge.connected()) WT.bridge.rsvp(id, b.dataset.rsvp === '1').catch((err) => WT.toast(err.message));
      WT.toast(b.dataset.rsvp === '1' ? 'RSVP saved' : 'RSVP cleared');
      WT.route();
    });
    document.title = 'Events — WUNDERLAND TV';
  }
  WT.views.events = function (main) {
    const list = events();
    paintEvents(main, list);
    if (WT.bridge && WT.bridge.connected()) {
      const at = location.hash;
      WT.bridge.events().then((body) => {
        if (location.hash !== at || !body || body.ok === false || !Array.isArray(body.events)) return;
        const s = load(); s.events = body.events; save(s);
        paintEvents(main, body.events);
      }).catch(() => {});
    }
  };

  WT.views.alerts = function (main) {
    const reminders = D.dueReminders(events(), Date.now()).map((e) => ({ id: e.id, text: 'Soon: ' + e.title }));
    const push = WT.bridge && WT.bridge.pushKey();
    main.innerHTML = `<div class="page" data-testid="alerts"><div class="eyebrow">Alerts</div><h1>Notification <em>center.</em></h1>
      <p class="note">${push ? 'Web push is available from MUSIC.' : 'Web push is off. MUSIC has not sent a push key, so reminders stay in this list.'}</p>
      ${reminders.length ? reminders.map((n) => `<div class="req"><b>${esc(n.text)}</b></div>`).join('') : '<p class="muted">Nothing due in the next hour. RSVP to an event to keep a reminder.</p>'}
      ${WT.footer()}</div>`;
    document.title = 'Alerts — WUNDERLAND TV';
  };

  WT.views.schedule = function (main) {
    const acc = WT.store.me();
    if (!acc) { main.innerHTML = `<div class="page">${WT.ui.empty({ title: 'Sign', em: 'in.', text: 'Scheduling needs your channel.' })}</div>`; return; }
    const mine = WT.store.myVideos();
    const sched = load().schedule;
    main.innerHTML = `<div class="page" data-testid="schedule"><div class="eyebrow">Studio</div><h1>Schedule <em>publishing.</em></h1><p>A future time hides the video from Home on this browser. The TV server does not store publish times yet.</p>
      ${mine.map((v) => `<div class="req" data-id="${esc(v.id)}"><b>${esc(v.title)}</b><p class="muted">${sched[v.id] ? 'Scheduled ' + new Date(sched[v.id]).toLocaleString() : 'Live in the feed'}</p><button class="btn sm" data-sch="1">Schedule tomorrow</button> <button class="btn sm" data-sch="0">Publish now</button></div>`).join('') || '<p class="muted">No videos.</p>'}
      <p><a class="btn" href="#/clips">Clips</a></p>${WT.footer()}</div>`;
    main.addEventListener('click', (e) => {
      const b = e.target.closest('[data-sch]'); if (!b) return;
      const id = b.closest('.req').dataset.id;
      const s = load();
      if (b.dataset.sch === '1') s.schedule[id] = Date.now() + 86400000; else delete s.schedule[id];
      save(s); WT.toast(b.dataset.sch === '1' ? 'Hidden until tomorrow' : 'Visible on Home'); WT.route();
    });
    document.title = 'Schedule — WUNDERLAND TV';
  };

  WT.views.clips = function (main) {
    const clips = load().clips;
    const mine = WT.store.myVideos()[0];
    main.innerHTML = `<div class="page" data-testid="clips"><div class="eyebrow">Studio</div><h1>Clips.</h1><p>A clip is a start and end on a video you already uploaded. It does not re-encode the file.</p>
      ${mine ? `<button class="btn solid" data-make>Clip the first 20 seconds of ${esc(mine.title)}</button>` : ''}
      ${clips.map((c) => `<div class="req"><a href="#/watch/${esc(c.videoId)}?t=${c.start}"><b>${esc(c.title)}</b></a><p class="muted">${c.start}s – ${c.end}s</p></div>`).join('') || '<p class="muted">No clips yet.</p>'}
      ${WT.footer()}</div>`;
    const btn = main.querySelector('[data-make]');
    if (btn) btn.onclick = () => {
      const made = D.makeClip(mine, 0, 20, mine.title + ' · open');
      if (!made.ok) { WT.toast(made.error); return; }
      const s = load(); s.clips = [made.clip].concat(s.clips); save(s); WT.toast('Clip saved'); WT.route();
    };
    document.title = 'Clips — WUNDERLAND TV';
  };
}
