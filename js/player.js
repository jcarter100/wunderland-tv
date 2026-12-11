/* WUNDERLAND TV player: one persistent <video> that moves between the watch page and the mini-player. */
(function (WT) {
  const { h, icon, fmtTime, clamp, parseChapters, esc } = WT.u;
  const SPEEDS = [0.25, 0.5, 0.75, 1, 1.25, 1.5, 1.75, 2];

  WT.createPlayer = function () {
    const st = () => WT.store.S.settings;
    const root = h(`<div class="wp paused" tabindex="0" aria-label="Video player" data-testid="player">
      <video playsinline preload="metadata"></video>
      <div class="wp-top"></div>
      <div class="wp-caption hidden"><span></span></div>
      <div class="wp-flash"></div><div class="wp-osd"></div><div class="wp-spin"></div>
      <div class="wp-shade"></div>
      <div class="wp-end hidden"></div>
      <div class="wp-menu hidden"></div>
      <div class="wp-bottom">
        <div class="wp-progress" role="slider" aria-label="Seek">
          <div class="wp-track"><div class="wp-buf"></div><div class="wp-hov"></div><div class="wp-play"></div><div class="wp-gaps"></div><div class="wp-knob"></div></div>
          <div class="wp-tip"><b></b><span></span></div>
        </div>
        <div class="wp-controls">
          <button class="wp-btn wp-prev hide-mini hidden" data-tip="Previous (Shift+P)">${icon('prev')}</button>
          <button class="wp-btn wp-pp" data-tip="Play (k)">${icon('play')}</button>
          <button class="wp-btn wp-next" data-tip="Next (Shift+N)">${icon('next')}</button>
          <div class="wp-vol"><button class="wp-btn wp-mute" data-tip="Mute (m)">${icon('vol')}</button><input type="range" min="0" max="1" step="0.02" aria-label="Volume"></div>
          <div class="wp-time">0:00 / 0:00</div>
          <div class="wp-chap"></div>
          <div class="wp-spacer"></div>
          <button class="wp-auto hide-mini" data-tip="Autoplay"><span class="sw"></span></button>
          <button class="wp-btn wp-cc" data-tip="Subtitles/CC (c)">${icon('cc')}</button>
          <button class="wp-btn wp-set hide-mini" data-tip="Settings">${icon('gear')}</button>
          <button class="wp-btn wp-pip" data-tip="Picture in picture">${icon('pip')}</button>
          <button class="wp-btn wp-minib" data-tip="Miniplayer (i)">${icon('mini')}</button>
          <button class="wp-btn wp-th hide-mini" data-tip="Theater mode (t)">${icon('theater')}</button>
          <button class="wp-btn wp-fs rt" data-tip="Full screen (f)">${icon('fs')}</button>
        </div>
      </div></div>`);
    const q = (s) => root.querySelector(s);
    const video = q('video');
    const holder = document.getElementById('player-holder');
    const mini = document.getElementById('mini');
    holder.appendChild(root);

    let cur = null, chapters = [], cues = null, list = null, viewCounted = false, uiT = 0, lastSave = 0, endT = 0, pendingStart = 0, loopOne = false, clickT = 0;
    const P = { root, video, nextProvider: null, prevProvider: null, onTheater: null, get current() { return cur; }, get isMini() { return mini.contains(root); } };

    function flash(name) { const f = q('.wp-flash'); f.innerHTML = icon(name); f.classList.remove('go'); void f.offsetWidth; f.classList.add('go'); }
    function osd(text) { const o = q('.wp-osd'); o.textContent = text; o.classList.remove('go'); void o.offsetWidth; o.classList.add('go'); }
    function showUI() { root.classList.add('show-ui'); clearTimeout(uiT); uiT = setTimeout(() => { if (!video.paused && !root.querySelector('.wp-menu:not(.hidden)')) root.classList.remove('show-ui'); }, 2600); }
    root.addEventListener('mousemove', showUI);
    root.addEventListener('mouseleave', () => { if (!video.paused) root.classList.remove('show-ui'); });

    function applySettings() {
      video.volume = st().volume; video.muted = st().muted; video.playbackRate = st().speed;
      q('.wp-auto').classList.toggle('on', !!st().autoplay);
      q('.wp-auto').dataset.tip = 'Autoplay is ' + (st().autoplay ? 'on' : 'off');
    }
    function renderGaps() {
      const d = video.duration || (cur && cur.duration) || 0; const g = q('.wp-gaps');
      g.innerHTML = d ? chapters.slice(1).map((c) => `<i style="left:calc(${(c.t / d) * 100}% - 1.5px)"></i>`).join('') : '';
    }
    function chapterAt(t) { let c = null; for (const x of chapters) if (x.t <= t) c = x; return c; }
    function updateTime() {
      const d = video.duration || 0, t = video.currentTime || 0;
      q('.wp-play').style.width = d ? (t / d) * 100 + '%' : 0;
      q('.wp-knob').style.left = d ? (t / d) * 100 + '%' : 0;
      q('.wp-time').textContent = fmtTime(t) + ' / ' + fmtTime(d || (cur && cur.duration));
      const c = chapterAt(t); const cc = q('.wp-chap'); const nt = c ? c.title : ''; if (cc.textContent !== nt) cc.textContent = nt;
      if (cues && st().captions) {
        const cue = cues.find((x) => t >= x[0] && t <= x[1]); const box = q('.wp-caption');
        box.classList.toggle('hidden', !cue); if (cue) box.firstElementChild.textContent = cue[2];
      } else q('.wp-caption').classList.add('hidden');
      if (cur && Math.abs(t - lastSave) > 4) { const dt = t - lastSave; lastSave = t; WT.store.setPos(cur.id, t, d); if (WT.v3 && dt > 0 && dt < 30) WT.v3.addWatch(cur.id, dt); }
      WT.emit('timeupdate', t);
    }
    function updateBuf() { const d = video.duration; if (!d || !video.buffered.length) return; let end = 0; for (let i = 0; i < video.buffered.length; i++) if (video.buffered.start(i) <= video.currentTime + 1) end = Math.max(end, video.buffered.end(i)); q('.wp-buf').style.width = (end / d) * 100 + '%'; }
    function updateVol() { const v = video.muted ? 0 : video.volume; q('.wp-mute').innerHTML = icon(v === 0 ? 'mute' : v < 0.5 ? 'vollow' : 'vol'); q('.wp-vol input').value = v; q('.wp-mute').dataset.tip = video.muted ? 'Unmute (m)' : 'Mute (m)'; }
    function updatePP() { const p = video.paused; root.classList.toggle('paused', p); q('.wp-pp').innerHTML = icon(p ? 'play' : 'pause'); q('.wp-pp').dataset.tip = p ? 'Play (k)' : 'Pause (k)'; }
    function updateCC() { const b = q('.wp-cc'); b.classList.toggle('on', !!(cues && st().captions)); b.classList.toggle('na', !cues); b.dataset.tip = cues ? 'Subtitles/CC (c)' : 'Subtitles unavailable'; }

    video.addEventListener('timeupdate', updateTime);
    video.addEventListener('progress', updateBuf);
    video.addEventListener('loadedmetadata', () => { renderGaps(); if (pendingStart) { video.currentTime = Math.min(pendingStart, video.duration - 1); pendingStart = 0; } updateTime(); if (cur && !cur.seed && !cur.duration) cur.duration = video.duration; });
    video.addEventListener('waiting', () => root.classList.add('loading'));
    video.addEventListener('playing', () => { root.classList.remove('loading'); if (cur && !viewCounted) { viewCounted = true; WT.store.view(cur.id); WT.store.addHistory(cur.id, video.currentTime, video.duration); } });
    video.addEventListener('canplay', () => root.classList.remove('loading'));
    video.addEventListener('play', () => { updatePP(); showUI(); hideEnd(); if (WT.v3 && cur) WT.v3.bindMedia(video, { title: cur.title, artist: (WT.store.getChannel(cur.ch) || {}).name || '' }); });
    video.addEventListener('pause', () => { updatePP(); if (cur) WT.store.setPos(cur.id, video.currentTime, video.duration); if (WT.v3 && cur) WT.v3.bindMedia(video, { title: cur.title, artist: (WT.store.getChannel(cur.ch) || {}).name || '' }); });
    video.addEventListener('volumechange', updateVol);
    video.addEventListener('ended', onEnded);
    video.addEventListener('error', () => { if (!cur) return; root.classList.remove('loading'); osd('Playback error — source unavailable'); });

    function togglePlay() { if (!cur) return; if (video.paused) { video.play().catch(() => {}); flash('play'); } else { video.pause(); flash('pause'); } }
    function seekBy(s) { if (!cur) return; video.currentTime = clamp(video.currentTime + s, 0, video.duration || 0); osd((s > 0 ? '+' : '') + s + ' seconds'); showUI(); }
    function seekTo(t) { if (!cur) return; if (video.readyState < 1) pendingStart = t; else video.currentTime = clamp(t, 0, video.duration || t); if (video.paused) video.play().catch(() => {}); showUI(); }
    function setVol(v) { video.volume = clamp(v, 0, 1); video.muted = video.volume === 0; st().volume = video.volume; st().muted = video.muted; WT.store.save(); }
    function toggleMute() { video.muted = !video.muted; if (!video.muted && video.volume === 0) video.volume = 0.5; st().muted = video.muted; WT.store.save(); osd(video.muted ? 'Muted' : 'Volume ' + Math.round(video.volume * 100) + '%'); }
    function setSpeed(r) { video.playbackRate = r; st().speed = r; WT.store.save(); osd(r === 1 ? 'Normal speed' : r + '×'); }
    function toggleCC() { if (!cues) { osd('Subtitles unavailable for this video'); return; } st().captions = !st().captions; WT.store.save(); updateCC(); updateTime(); osd('Subtitles ' + (st().captions ? 'on — English' : 'off')); }
    function toggleFS() { if (document.fullscreenElement) document.exitFullscreen(); else if (root.requestFullscreen) root.requestFullscreen().catch(() => {}); }
    document.addEventListener('fullscreenchange', () => { const fs = document.fullscreenElement === root; q('.wp-fs').innerHTML = icon(fs ? 'fsx' : 'fs'); q('.wp-fs').dataset.tip = fs ? 'Exit full screen (f)' : 'Full screen (f)'; });

    // progress bar
    const prog = q('.wp-progress');
    const posFrom = (e) => { const r = prog.getBoundingClientRect(); return clamp((e.clientX - r.left) / r.width, 0, 1); };
    prog.addEventListener('mousemove', (e) => {
      const d = video.duration || (cur && cur.duration) || 0; const p = posFrom(e);
      q('.wp-hov').style.width = p * 100 + '%';
      const tip = q('.wp-tip'); const c = chapterAt(p * d);
      tip.querySelector('b').textContent = c ? c.title : ''; tip.querySelector('span').textContent = fmtTime(p * d);
      const r = prog.getBoundingClientRect(); tip.style.left = clamp(p * r.width, 60, r.width - 60) + 'px';
    });
    prog.addEventListener('pointerdown', (e) => {
      if (!cur || !video.duration) return; e.preventDefault(); prog.setPointerCapture(e.pointerId); prog.classList.add('drag');
      const wasPaused = video.paused; video.pause();
      const move = (ev) => { video.currentTime = posFrom(ev) * video.duration; updateTime(); prog.dispatchEvent(new MouseEvent('mousemove', { clientX: ev.clientX })); };
      move(e);
      const up = () => { prog.classList.remove('drag'); prog.removeEventListener('pointermove', move); prog.removeEventListener('pointerup', up); if (!wasPaused) video.play().catch(() => {}); };
      prog.addEventListener('pointermove', move); prog.addEventListener('pointerup', up);
    });
    q('.wp-chap').addEventListener('click', () => WT.emit('openchapters'));

    // controls
    q('.wp-pp').onclick = togglePlay;
    q('.wp-next').onclick = () => goNext(true);
    q('.wp-prev').onclick = () => { const p = P.prevProvider && P.prevProvider(); if (p) WT.go(p); };
    q('.wp-mute').onclick = toggleMute;
    q('.wp-vol input').oninput = (e) => setVol(+e.target.value);
    q('.wp-cc').onclick = toggleCC;
    q('.wp-fs').onclick = toggleFS;
    q('.wp-th').onclick = () => P.onTheater && P.onTheater();
    q('.wp-minib').onclick = () => { if (P.isMini) WT.go('#/watch/' + cur.id); else P.goMini(); };
    q('.wp-pip').onclick = async () => {
      try {
        if (document.pictureInPictureElement) await document.exitPictureInPicture();
        else if (video.requestPictureInPicture) await video.requestPictureInPicture();
        else osd('Picture in picture is not available in this browser');
      } catch (e) { osd('Picture in picture is not available'); }
    };
    q('.wp-auto').onclick = () => { st().autoplay = !st().autoplay; WT.store.save(); applySettings(); osd('Autoplay ' + (st().autoplay ? 'on' : 'off')); WT.emit('autoplay'); };
    q('.wp-set').onclick = (e) => { e.stopPropagation(); const m = q('.wp-menu'); if (m.classList.contains('hidden')) menuMain(); else m.classList.add('hidden'); };
    video.addEventListener('click', () => { if (P.isMini) { togglePlay(); return; } clearTimeout(clickT); clickT = setTimeout(togglePlay, 180); q('.wp-menu').classList.add('hidden'); });
    video.addEventListener('dblclick', () => { clearTimeout(clickT); toggleFS(); });
    root.addEventListener('click', (e) => { if (!e.target.closest('.wp-menu') && !e.target.closest('.wp-set')) q('.wp-menu').classList.add('hidden'); });

    function menuMain() {
      const m = q('.wp-menu'); m.classList.remove('hidden');
      m.innerHTML = `<div class="mt">Settings</div>
        <button data-a="speed"><span>Playback speed</span><span>${video.playbackRate === 1 ? 'Normal' : video.playbackRate + '×'} ›</span></button>
        <button data-a="cc"><span>Subtitles/CC</span><span>${cues ? (st().captions ? 'English' : 'Off') : 'Unavailable'}</span></button>
        <button data-a="loop"><span>Loop video</span><span>${loopOne ? 'On' : 'Off'}</span></button>
        <button data-a="auto"><span>Autoplay next</span><span>${st().autoplay ? 'On' : 'Off'}</span></button>
        <button data-a="keys"><span>Keyboard shortcuts</span><span>?</span></button>`;
      m.onclick = (e) => {
        const b = e.target.closest('button'); if (!b) return; e.stopPropagation(); const a = b.dataset.a;
        if (a === 'speed') return menuSpeed();
        if (a === 'cc') toggleCC();
        if (a === 'loop') { loopOne = !loopOne; video.loop = loopOne; osd('Loop ' + (loopOne ? 'on' : 'off')); }
        if (a === 'auto') q('.wp-auto').click();
        if (a === 'keys') { m.classList.add('hidden'); WT.ui.shortcuts(); return; }
        menuMain();
      };
    }
    function menuSpeed() {
      const m = q('.wp-menu');
      m.innerHTML = `<div class="mt">‹ Playback speed</div>` + SPEEDS.map((s) => `<button data-s="${s}" class="${s === video.playbackRate ? 'sel' : ''}"><span>${s === 1 ? 'Normal' : s + '×'}</span></button>`).join('');
      m.onclick = (e) => { e.stopPropagation(); if (e.target.closest('.mt')) return menuMain(); const b = e.target.closest('button'); if (!b) return; setSpeed(+b.dataset.s); menuSpeed(); };
    }

    // end screen / autoplay
    function hideEnd() { clearInterval(endT); q('.wp-end').classList.add('hidden'); }
    function goNext(manual) {
      const n = P.nextProvider && P.nextProvider(manual);
      if (n) WT.go(n.hash);
    }
    function onEnded() {
      if (!cur) return;
      WT.store.setPos(cur.id, video.duration, video.duration);
      const n = P.nextProvider && P.nextProvider(false);
      if (!n) { root.classList.add('paused'); return; }
      if (n.immediate) return WT.go(n.hash);
      if (!st().autoplay || P.isMini) return;
      const e = q('.wp-end'); let left = 8; e.classList.remove('hidden');
      const paint = () => { e.innerHTML = `<div class="next"><div class="count">Up next in ${left}</div><img src="${esc(n.video.thumb)}" alt=""><h3>${esc(n.video.title)}</h3><div class="muted" style="color:#bbb;font-size:12px">${esc((WT.store.getChannel(n.video.ch) || {}).name || '')}</div><div class="row"><button class="btn" data-x="cancel">Cancel</button><button class="btn solid" data-x="play">Play now</button></div></div>`; };
      paint();
      endT = setInterval(() => { left--; if (left <= 0) { hideEnd(); WT.go(n.hash); } else paint(); }, 1000);
      e.onclick = (ev) => { const x = ev.target.closest('[data-x]'); if (!x) return; hideEnd(); if (x.dataset.x === 'play') WT.go(n.hash); };
    }

    P.load = function (v, opts = {}) {
      hideEnd();
      const nextSrc = v.url || '';
      const sameSrc = !nextSrc || (video.currentSrc && video.currentSrc.indexOf(nextSrc) !== -1) || (video.src && video.src.indexOf(nextSrc) !== -1);
      if (cur && cur.id === v.id && video.src && sameSrc) { if (opts.t != null) seekTo(opts.t); return; }
      if (cur) WT.store.setPos(cur.id, video.currentTime, video.duration);
      cur = v; viewCounted = false; lastSave = 0; loopOne = false; video.loop = false;
      chapters = parseChapters(v.desc, v.duration);
      cues = v.captions && window.WT_CAPTIONS && window.WT_CAPTIONS[v.captions] ? window.WT_CAPTIONS[v.captions] : null;
      q('.wp-top').textContent = v.title; q('.wp-caption').classList.add('hidden');
      q('.wp-play').style.width = 0; q('.wp-buf').style.width = 0; q('.wp-gaps').innerHTML = '';
      const res = WT.store.resumePos(v.id);
      pendingStart = opts.t != null ? opts.t : res || v.start || 0;
      root.classList.add('loading');
      video.poster = v.thumb || '';
      video.src = (WT.v3 && WT.v3.offlineSrc(v.id)) || v.url || '';
      if (WT.v3) WT.v3.bindMedia(video, { title: v.title, artist: (WT.store.getChannel(v.ch) || {}).name || '' });
      applySettings(); updateVol(); updateCC(); updatePP(); renderGaps();
      if (opts.autoplay !== false) video.play().catch(() => { root.classList.remove('loading'); updatePP(); });
      updateMiniInfo();
    };
    P.mount = function (slot) { slot.innerHTML = ''; slot.appendChild(root); mini.classList.remove('on'); root.classList.remove('is-mini'); root.focus({ preventScroll: true }); };
    P.goMini = function () { if (!cur) return; WT.emit('gomini'); };
    P.toMini = function () { if (!cur) return; mini.querySelector('.mini-slot').appendChild(root); mini.classList.add('on'); root.classList.add('is-mini'); if (document.fullscreenElement) document.exitFullscreen(); updateMiniInfo(); };
    P.park = function () { holder.appendChild(root); mini.classList.remove('on'); };
    P.stop = function () { if (cur) WT.store.setPos(cur.id, video.currentTime, video.duration); video.pause(); video.removeAttribute('src'); video.load(); cur = null; P.park(); hideEnd(); };
    P.chapters = () => chapters;
    P.seekTo = seekTo; P.togglePlay = togglePlay; P.toggleCC = toggleCC; P.showUI = showUI;
    P.setListMode = (on) => q('.wp-prev').classList.toggle('hidden', !on);
    P.setTheaterIcon = (on) => { q('.wp-th').innerHTML = icon(on ? 'theaterx' : 'theater'); q('.wp-th').dataset.tip = on ? 'Default view (t)' : 'Theater mode (t)'; };
    function updateMiniInfo() {
      if (!cur) return; const ch = WT.store.getChannel(cur.ch) || {};
      mini.querySelector('.mini-info b').textContent = cur.title; mini.querySelector('.mini-info small').textContent = ch.name || '';
    }
    mini.querySelector('.mini-expand').onclick = () => cur && WT.go('#/watch/' + cur.id);
    mini.querySelector('.mini-info div').onclick = () => cur && WT.go('#/watch/' + cur.id);
    mini.querySelector('.mini-close').onclick = () => P.stop();

    P.handleKey = function (e) {
      if (!cur) return false;
      const k = e.key;
      const map = {
        k: togglePlay, ' ': togglePlay, j: () => seekBy(-10), l: () => seekBy(10), ArrowLeft: () => seekBy(-5), ArrowRight: () => seekBy(5),
        ArrowUp: () => { setVol(video.volume + 0.05); osd('Volume ' + Math.round(video.volume * 100) + '%'); }, ArrowDown: () => { setVol(video.volume - 0.05); osd('Volume ' + Math.round(video.volume * 100) + '%'); },
        m: toggleMute, f: toggleFS, c: toggleCC, t: () => P.onTheater && !P.isMini && P.onTheater(), i: () => { if (P.isMini) WT.go('#/watch/' + cur.id); else P.goMini(); },
        Home: () => seekTo(0), End: () => { video.currentTime = video.duration - 0.5; },
        ',': () => { if (video.paused) video.currentTime = Math.max(0, video.currentTime - 1 / 24); }, '.': () => { if (video.paused) video.currentTime += 1 / 24; },
      };
      if (e.shiftKey && (k === '>' || k === '.')) { const i = SPEEDS.indexOf(video.playbackRate); setSpeed(SPEEDS[Math.min(SPEEDS.length - 1, i + 1)] || 1); return true; }
      if (e.shiftKey && (k === '<' || k === ',')) { const i = SPEEDS.indexOf(video.playbackRate); setSpeed(SPEEDS[Math.max(0, i - 1)] || 1); return true; }
      if (e.shiftKey && (k === 'N' || k === 'n')) { goNext(true); return true; }
      if (e.shiftKey && (k === 'P' || k === 'p')) { q('.wp-prev').click(); return true; }
      if (/^[0-9]$/.test(k) && video.duration) { video.currentTime = (+k / 10) * video.duration; showUI(); return true; }
      const fn = map[k.length === 1 ? k.toLowerCase() : k];
      if (!fn) return false;
      if (P.isMini && !['k', ' ', 'm', 'i', 'j', 'l'].includes(k.toLowerCase())) return false;
      fn(); showUI(); return true;
    };
    applySettings(); updateVol();
    return P;
  };
})(window.WT);
