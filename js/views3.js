/* WUNDERLAND TV views, part 3: Studio dashboard, upload flow, settings. */
(function (WT) {
  const { esc, icon, fmtTime, fmtCount, fmtFull, fmtDate } = WT.u;
  const maxMb = () => WT.store.config().maxUploadMb;
  const fmtLimit = () => (maxMb() >= 1024 ? +(maxMb() / 1024).toFixed(1) + ' GB' : maxMb() + ' MB');
  const st = () => WT.store.S;

  /* ---------- frame capture helpers ---------- */
  function coverDraw(src, w, h) { const c = document.createElement('canvas'); c.width = w; c.height = h; const x = c.getContext('2d'); const sw = src.videoWidth || src.naturalWidth || src.width, sh = src.videoHeight || src.naturalHeight || src.height; const s = Math.max(w / sw, h / sh); x.fillStyle = '#111'; x.fillRect(0, 0, w, h); x.drawImage(src, (w - sw * s) / 2, (h - sh * s) / 2, sw * s, sh * s); return c.toDataURL('image/jpeg', 0.82); }
  function probe(url) {
    return new Promise((res, rej) => {
      const v = document.createElement('video'); v.muted = true; v.preload = 'auto'; v.playsInline = true; v.src = url;
      const to = setTimeout(() => rej(new Error('Timed out reading the video')), 20000);
      v.onloadedmetadata = () => { clearTimeout(to); res(v); };
      v.onerror = () => { clearTimeout(to); rej(new Error('This file format cannot be played by your browser')); };
    });
  }
  async function captureFrames(v, fracs, vertical) {
    const out = [];
    for (const f of fracs) {
      await new Promise((res) => { const done = () => { v.removeEventListener('seeked', done); res(); }; v.addEventListener('seeked', done); v.currentTime = Math.max(0.05, (v.duration || 1) * f); setTimeout(res, 2500); });
      try { out.push(vertical ? coverDraw(v, 360, 640) : coverDraw(v, 640, 360)); } catch (e) { /* tainted or not decodable */ }
    }
    return out;
  }
  function imageFileToThumb(file) { return new Promise((res, rej) => { const img = new Image(); img.onload = () => { res(coverDraw(img, 640, 360)); URL.revokeObjectURL(img.src); }; img.onerror = () => rej(new Error('Unsupported image')); img.src = URL.createObjectURL(file); }); }

  /* ---------- UPLOAD ---------- */
  const snipMax = () => WT.store.config().snipMaxSeconds || 90;
  /** opts.sound = a public Snip whose sound you are using ("Use this sound" / remix). */
  WT.upload = function (file, opts) {
    opts = opts && !(opts instanceof Event) ? opts : {};
    if (document.querySelector('.modal-back .up')) return; // already open
    if (!WT.ui.requireAuth('Sign in to upload videos to your channel.')) return;
    const acc = WT.store.me();
    const sound = opts.sound ? WT.store.getVideo(opts.sound) : null;
    let data = { file: null, url: '', meta: null, frames: [], thumbIdx: 0, custom: null, vis: 'public', remixOf: sound ? (sound.remixOf || sound.id) : null };
    const m = WT.ui.modal(sound ? 'New Snip with this sound' : 'Upload video', '<div class="up"></div>', { wide: true, noFocus: true, onClose: () => { if (data.uploading) { data.cancelled = true; WT.toast('Upload cancelled'); } if (data.url) URL.revokeObjectURL(data.url); } });
    const box = m.q('.up');
    const steps = (n) => `<div class="steps">${['Select', 'Details', 'Visibility'].map((s, i) => `<span class="${i === n ? 'on' : ''}">${i + 1} · ${s}</span>`).join('')}</div>`;
    function step1(err) {
      box.innerHTML = steps(0) + `<div class="drop"><span class="hex dark" style="--s:104px;margin:0 auto 22px">${icon('upload')}</span><h3>Drag and drop a video file to upload</h3><p>MP4, WebM or MOV, up to ${fmtLimit()}. Videos and Snips (vertical, up to ${snipMax()} seconds) are published on your WUNDERLAND TV channel.</p>${sound ? `<p><b>♫ Using the sound from “${esc(sound.title)}”</b> — the original stays credited and linked. Record your Snip with this sound, then upload it here.</p>` : ''}<label class="btn solid lg">Select file<input type="file" accept="video/*,.mkv,.mov" hidden></label>${err ? `<p style="margin-top:18px;color:var(--ink)"><b>${esc(err)}</b></p>` : ''}</div>`;
      const drop = box.querySelector('.drop');
      box.querySelector('input').onchange = (e) => e.target.files[0] && pick(e.target.files[0]);
      drop.ondragover = (e) => { e.preventDefault(); drop.classList.add('over'); };
      drop.ondragleave = () => drop.classList.remove('over');
      drop.ondrop = (e) => { e.preventDefault(); drop.classList.remove('over'); const f = e.dataTransfer.files[0]; if (f) pick(f); };
    }
    async function pick(f) {
      if (!/^video\//.test(f.type) && !/\.(mp4|webm|mov|m4v|ogv|mkv)$/i.test(f.name)) return step1('That file is not a video.');
      if (f.size > maxMb() * 1048576) return step1(`That file is ${(f.size / 1048576).toFixed(0)} MB. The upload limit is ${fmtLimit()}.`);
      box.innerHTML = steps(0) + `<div class="drop"><h3>Reading “${esc(f.name)}”…</h3><p>Capturing thumbnail frames.</p><div class="pbar-line" style="max-width:320px;margin:0 auto"><i style="width:60%"></i></div></div>`;
      data.file = f; data.url = URL.createObjectURL(f);
      try {
        const v = await probe(data.url);
        const vertical = v.videoHeight > v.videoWidth;
        data.meta = { duration: v.duration, width: v.videoWidth, height: v.videoHeight, vertical };
        data.frames = await captureFrames(v, [0.2, 0.5, 0.8]);
        data.short = !!data.remixOf || (v.videoHeight >= v.videoWidth && v.duration <= snipMax());
        if (data.remixOf && v.duration > snipMax() + 0.5) throw new Error(`Snips can be at most ${snipMax()} seconds. This file is ${fmtTime(v.duration)}.`);
        step2();
      } catch (e) { URL.revokeObjectURL(data.url); data.url = ''; step1(e.message); }
    }
    function thumbPicker() {
      return `<div class="thumbs-pick">${data.frames.map((f, i) => `<button type="button" data-t="${i}" class="${!data.custom && data.thumbIdx === i ? 'on' : ''}" style="background-image:url('${f}')" aria-label="Auto frame ${i + 1}"></button>`).join('')}
        <label class="${data.custom ? 'on' : ''}" style="cursor:pointer"><button type="button" class="${data.custom ? 'on' : ''}" data-t="custom" style="${data.custom ? `background-image:url('${data.custom}')` : ''};width:100%;height:100%;pointer-events:none">${data.custom ? '' : icon('image') + '<br>Upload thumbnail'}</button><input type="file" accept="image/*" hidden data-thumbfile></label></div>`;
    }
    function step2() {
      const base = data.file.name.replace(/\.[^.]+$/, '').replace(/[_-]+/g, ' ');
      data.title = data.title || base; data.desc = data.desc || ''; data.cat = data.cat || 'Cinema';
      box.innerHTML = steps(1) + `<div class="up-grid"><div>
        <label class="field"><span>Title (required)</span><input class="input" data-f="title" maxlength="100" value="${esc(data.title)}"></label>
        <label class="field"><span>Description</span><textarea class="textarea" data-f="desc" maxlength="5000" placeholder="Tell viewers about your video. Timestamps like “0:00 Intro” on their own lines become chapters.">${esc(data.desc)}</textarea></label>
        <div class="field"><span>Thumbnail — auto-captured from your video, or upload your own</span>${thumbPicker()}</div>
        <div style="display:grid;grid-template-columns:1fr 1fr;gap:12px"><label class="field"><span>Category</span><select class="select" data-f="cat">${['Cinema', 'Animation', 'Sci-Fi', 'Nature', 'Trailers', 'Archive', 'Llamas', 'Behind the scenes', 'Music', 'Education'].map((c) => `<option ${c === data.cat ? 'selected' : ''}>${c}</option>`).join('')}</select></label>
        <label class="field"><span>Tags (comma separated)</span><input class="input" data-f="tags" value="${esc(data.tags || '')}" placeholder="e.g. film, study"></label></div>
        <label class="check" style="align-items:flex-start"><input type="checkbox" data-f="short" ${data.short ? 'checked' : ''} ${data.remixOf ? 'disabled' : ''} style="margin-top:3px"><span>Publish as a Snip<br><small class="muted" style="font-size:12px">Auto-detected: ${data.meta.vertical ? 'vertical' : 'landscape'}, ${fmtTime(data.meta.duration)}. Snips are vertical or square, up to ${snipMax()} seconds, and appear in the Snips feed. Add #hashtags to the title or description.</small></span></label>
        ${data.remixOf ? '' : `<label class="field"><span>Sound name (optional — others can make Snips with your sound)</span><input class="input" data-f="sound" maxlength="80" value="${esc(data.sound || '')}" placeholder="Original sound — ${esc(acc.name)}"></label>`}
      </div><div class="up-prev"><video src="${data.url}" controls muted playsinline></video><div class="meta"><span>Filename</span>${esc(data.file.name)}<span>Size · Duration · Resolution</span>${(data.file.size / 1048576).toFixed(1)} MB · ${fmtTime(data.meta.duration)} · ${data.meta.width}×${data.meta.height}</div></div></div>`;
      m.el.querySelector('.modal-foot') && m.el.querySelector('.modal-foot').remove();
      const foot = WT.u.h(`<div class="modal-foot"><button class="btn ghost" data-back>Back</button><button class="btn solid" data-next>Next →</button></div>`); m.el.querySelector('.modal').appendChild(foot);
      foot.querySelector('[data-back]').onclick = () => { foot.remove(); step1(); };
      foot.querySelector('[data-next]').onclick = () => { read(); if (!data.title.trim()) { box.querySelector('[data-f=title]').focus(); WT.toast('A title is required'); return; } if (data.short && data.meta.duration > snipMax() + 0.5) { WT.toast(`Snips can be at most ${snipMax()} seconds. Untick “Publish as a Snip” to post it as a regular video.`); return; } foot.remove(); step3(); };
      box.addEventListener('click', onPick);
      box.querySelector('[data-thumbfile]').onchange = async (e) => { const f = e.target.files[0]; if (!f) return; try { data.custom = await imageFileToThumb(f); read(); step2(); } catch (err) { WT.toast(err.message); } };
    }
    function onPick(e) { const b = e.target.closest('[data-t]'); if (!b || b.dataset.t === 'custom') return; data.thumbIdx = +b.dataset.t; data.custom = null; box.querySelectorAll('.thumbs-pick button').forEach((x) => x.classList.toggle('on', x === b)); }
    function read() { const g = (k) => box.querySelector(`[data-f=${k}]`); if (!g('title')) return; data.title = g('title').value; data.desc = g('desc').value; data.cat = g('cat').value; data.tags = g('tags').value; data.short = !!data.remixOf || g('short').checked; if (g('sound')) data.sound = g('sound').value; }
    function step3() {
      box.removeEventListener('click', onPick);
      box.innerHTML = steps(2) + `<div class="up-grid"><div><h3 style="font-family:var(--display);letter-spacing:-.03em;margin:0 0 6px">Visibility</h3><p class="muted" style="margin:0 0 14px">Choose when to publish and who can see your video.</p>
        ${[['public', 'Public', 'Everyone can watch; appears in feeds, search and your channel.'], ['unlisted', 'Unlisted', 'Anyone with the link can watch. Not shown in feeds or search.'], ['private', 'Private', 'Only you (this account) can watch.']].map(([k, l, d]) => `<label class="check" style="align-items:flex-start;padding:12px 0;border-bottom:1px solid var(--line)"><input type="radio" name="vis" value="${k}" ${data.vis === k ? 'checked' : ''} style="margin-top:3px"><span><b style="font-family:var(--display)">${l}</b><br><small class="muted">${d}</small></span></label>`).join('')}
        <div class="pub-status" style="margin-top:18px"></div></div>
        <div class="up-prev"><img src="${data.custom || data.frames[data.thumbIdx] || ''}" style="width:100%;aspect-ratio:16/9;object-fit:cover;background:#111" alt=""><div class="meta"><b style="font-family:var(--display)">${esc(data.title)}</b><span>Channel</span>${esc(acc.name)}<span>Type</span>${data.short ? 'Snip' : 'Video'}</div></div></div>`;
      const foot = WT.u.h(`<div class="modal-foot"><button class="btn ghost" data-back>Back</button><button class="btn solid" data-pub>${icon('upload')} Publish</button></div>`); m.el.querySelector('.modal').appendChild(foot);
      box.querySelectorAll('input[name=vis]').forEach((r) => (r.onchange = () => (data.vis = r.value)));
      foot.querySelector('[data-back]').onclick = () => { foot.remove(); step2(); };
      foot.querySelector('[data-pub]').onclick = async (e) => {
        e.target.disabled = true; foot.querySelector('[data-back]').disabled = true;
        const status = box.querySelector('.pub-status'); status.innerHTML = `<div class="label" data-lbl>Uploading… 0%</div><div class="pbar-line"><i style="width:0%"></i></div><small class="muted" data-sz></small>`;
        const bar = status.querySelector('i'), lbl = status.querySelector('[data-lbl]'), sz = status.querySelector('[data-sz]');
        const total = data.file.size; const mb = (n) => (n / 1048576).toFixed(n < 10485760 ? 1 : 0);
        let id = null;
        try {
          const meta = { title: data.title.trim(), desc: data.desc.trim(), cat: data.cat, tags: data.tags || '', thumb: data.custom || data.frames[data.thumbIdx] || null, duration: data.meta.duration, width: data.meta.width, height: data.meta.height, short: data.short, visibility: data.vis, size: total, fileName: data.file.name, remixOf: data.remixOf || undefined, sound: data.sound || '' };
          const r = await WT.store.createUpload(meta); id = r.id; data.uploading = true;
          const t0 = Date.now();
          const video = await WT.store.uploadFile(id, data.file, r.chunkBytes || WT.store.config().chunkBytes, (done) => {
            const p = Math.min(99, Math.floor((done / total) * 100)); bar.style.width = p + '%'; lbl.textContent = 'Uploading… ' + p + '%';
            const secs = (Date.now() - t0) / 1000; const rate = done / Math.max(secs, 0.5); const left = rate ? (total - done) / rate : 0;
            sz.textContent = `${mb(done)} of ${mb(total)} MB${secs > 2 && left > 1 ? ' · about ' + fmtTime(left) + ' left' : ''}`;
          }, () => data.cancelled);
          data.uploading = false; bar.style.width = '100%'; lbl.textContent = 'Verified and published';
          setTimeout(() => { m.close(); WT.toast('Published: ' + video.title, { label: 'View', fn: () => WT.go(video.short ? '#/snips/' + video.id : '#/watch/' + video.id) }); WT.emit('lists'); if (location.hash.startsWith('#/studio') || location.hash.startsWith('#/channel/')) WT.route(); else WT.go('#/studio'); }, 400);
        } catch (err) {
          data.uploading = false;
          if (id) WT.store.api('DELETE', '/api/videos/' + id).catch(() => {});
          if (err.cancelled) return;
          status.innerHTML = `<b>Upload failed: ${esc(err.message || err)}</b><p class="muted">Check your connection and try again.</p>`; e.target.disabled = false; foot.querySelector('[data-back]').disabled = false;
        }
      };
    }
    if (file) pick(file); else step1();
  };

  /* ---------- STUDIO ---------- */
  WT.views.studio = function (main, parts, q) {
    const acc = WT.store.me();
    if (!acc) { main.innerHTML = `<div class="page">${WT.ui.empty({ icon: 'studio', title: 'Studio', em: 'awaits.', text: 'Sign in to upload videos and manage your channel.', actions: `<button class="btn solid lg" data-signin>${icon('user')} Sign in</button>` })}</div>`; return; }
    const tab = q.get('tab') || 'videos';
    if (tab === 'analytics' || tab === 'reports') return studioExtra(main, acc, tab);
    const mine = WT.store.myVideos();
    const ch = WT.store.getChannel(acc.ch) || { subs: 0 };
    const list = mine.filter((v) => (tab === 'shorts' ? v.short : !v.short));
    const totals = mine.reduce((a, v) => ({ views: a.views + v.views, likes: a.likes + v.likes, comments: a.comments + (v.comments || 0) }), { views: 0, likes: 0, comments: 0 });
    main.innerHTML = `<div class="page"><div class="studio-head"><div><div class="eyebrow" style="margin-bottom:10px">WUNDERLAND TV Studio</div><h1 class="page-title" style="margin:0">Channel <em>dashboard.</em></h1><p class="muted" style="margin:8px 0 0">${esc(acc.name)} · ${esc(acc.handle)}</p></div>
      <div style="display:flex;gap:8px"><a class="btn" href="#/channel/${esc(acc.ch)}">${icon('user')} View channel</a><button class="btn solid" data-upload>${icon('upload')} Upload videos</button></div></div>
      <div class="stats"><div><b>${fmtCount(ch.subs)}</b><span>Subscribers</span></div><div><b>${fmtCount(totals.views)}</b><span>Total views</span></div><div><b>${mine.length}</b><span>Videos & Snips</span></div><div><b>${fmtCount(totals.likes)}</b><span>Likes · ${fmtCount(totals.comments)} comments</span></div></div>
      <nav class="tabs"><a href="#/studio" class="${tab === 'videos' ? 'on' : ''}">Videos (${mine.filter((v) => !v.short).length})</a><a href="#/studio?tab=shorts" class="${tab === 'shorts' ? 'on' : ''}">Snips (${mine.filter((v) => v.short).length})</a>${studioTabsExtra(tab)}</nav>
      ${list.length ? `<div class="table-wrap"><table class="table"><thead><tr><th>${tab === 'shorts' ? 'Snip' : 'Video'}</th><th>Visibility</th><th>Date</th><th>Views</th><th>Comments</th><th>Likes (vs. dislikes)</th><th></th></tr></thead><tbody>
        ${list.map((v) => { const ratio = v.likes + v.dislikes ? v.likes / (v.likes + v.dislikes) : 0; return `<tr data-id="${esc(v.id)}"><td><div class="vid">${WT.ui.thumbHTML(v, { hint: false })}<div><b>${esc(v.title)}</b><small>${esc(v.desc || 'Add description')}</small></div></div></td>
          <td>${icon(v.visibility === 'public' ? 'globe' : v.visibility === 'unlisted' ? 'link' : 'lock')} ${esc(v.visibility)}</td><td>${fmtDate(v.published)}<br><small class="muted">Published</small></td><td>${fmtFull(v.views)}</td><td>${fmtFull(v.comments || 0)}</td>
          <td>${v.likes + v.dislikes ? Math.round(ratio * 100) + '%' : '—'}<div class="likebar"><i style="width:${ratio * 100}%"></i></div><small class="muted">${v.likes} likes</small></td>
          <td><div class="acts"><button class="icon-btn sm" data-a="edit" title="Details">${icon('edit')}</button><a class="icon-btn sm" href="${v.short ? '#/snips/' : '#/watch/'}${esc(v.id)}" title="View on WUNDERLAND TV">${icon('play')}</a><button class="icon-btn sm" data-a="del" title="Delete forever">${icon('trash')}</button></div></td></tr>`; }).join('')}</tbody></table></div>`
        : WT.ui.empty({ compact: true, icon: tab === 'shorts' ? 'shorts' : 'upload', title: 'No ' + (tab === 'shorts' ? 'Snips' : tab), em: 'yet.', text: tab === 'shorts' ? 'Snips are vertical or square videos up to 90 seconds. Upload one and manage it here.' : 'Upload a video from your device. It is published on your channel and, when public, in the feed and in search.', actions: WT.ui.uploadBtn(tab === 'shorts' ? 'Upload a Snip' : 'Upload videos') })}
      ${WT.footer()}</div>`;
    main.addEventListener('click', (e) => {
      const b = e.target.closest('[data-a]'); if (!b) return; const id = b.closest('tr').dataset.id; const up = WT.store.getVideo(id); if (!up) return;
      if (b.dataset.a === 'del') WT.ui.confirmBox('Delete video permanently?', `“${esc(up.title)}” will be deleted for everyone, including its file, thumbnail, comments and likes. This can't be undone.`, 'Delete forever', async () => { try { if (WT.player.current && WT.player.current.id === id) WT.player.stop(); await WT.store.deleteVideo(id); WT.toast('Video deleted'); WT.emit('lists'); WT.route(); } catch (x) { WT.toast(x.message); } });
      if (b.dataset.a === 'edit') editUpload(up);
    });
    document.title = 'Studio — WUNDERLAND TV';
  };
  const studioTabsExtra = (tab) => `<a href="#/studio?tab=analytics" class="${tab === 'analytics' ? 'on' : ''}">Analytics</a>${WT.store.isAdmin() ? `<a href="#/studio?tab=reports" class="${tab === 'reports' ? 'on' : ''}">Reports</a>` : ''}`;
  function studioExtra(main, acc, tab) {
    const head = `<div class="studio-head"><div><div class="eyebrow" style="margin-bottom:10px">WUNDERLAND TV Studio</div><h1 class="page-title" style="margin:0">${tab === 'analytics' ? 'Channel <em>analytics.</em>' : 'Moderation <em>queue.</em>'}</h1><p class="muted" style="margin:8px 0 0">${esc(acc.name)} · ${esc(acc.handle)}</p></div>
      <div style="display:flex;gap:8px"><a class="btn" href="#/channel/${esc(acc.ch)}">${icon('user')} View channel</a><button class="btn solid" data-upload>${icon('upload')} Upload</button></div></div>
      <nav class="tabs"><a href="#/studio">Videos</a><a href="#/studio?tab=shorts">Snips</a>${studioTabsExtra(tab)}</nav>`;
    main.innerHTML = `<div class="page">${head}<div data-body><p class="muted">Loading…</p></div>${WT.footer()}</div>`;
    const body = main.querySelector('[data-body]');
    const at = location.hash;
    if (tab === 'analytics') {
      WT.store.analytics().then((a) => {
        if (location.hash !== at) return;
        const days = []; const map = new Map(a.days.map((d) => [d.day, d.views]));
        for (let i = 27; i >= 0; i--) { const d = new Date(Date.now() - i * 86400000).toISOString().slice(0, 10); days.push([d, map.get(d) || 0]); }
        const max = Math.max(1, ...days.map((d) => d[1])); const sum = days.reduce((s, d) => s + d[1], 0);
        body.innerHTML = `<div class="stats"><div><b>${fmtCount(a.subs)}</b><span>Subscribers</span></div><div><b>${fmtCount(a.totals.views)}</b><span>Lifetime views</span></div><div><b>${fmtCount(sum)}</b><span>Views · last 28 days</span></div><div><b>${fmtCount(a.totals.likes)}</b><span>Likes · ${fmtCount(a.totals.comments)} comments</span></div><div><b>${a.totals.videos - a.totals.snips} · ${a.totals.snips}</b><span>Videos · Snips</span></div><div><b>${fmtCount(a.remixes)}</b><span>Snips using your sounds</span></div></div>
          <h3 style="font-family:var(--display);margin:26px 0 10px">Views per day</h3>
          <div class="spark-bars" role="img" aria-label="Views per day for the last 28 days" style="display:flex;align-items:flex-end;gap:3px;height:140px;border-bottom:1px solid var(--line)">${days.map(([d, n]) => `<i title="${d}: ${n} views" style="flex:1;background:var(--ink);opacity:${n ? 0.85 : 0.12};height:${Math.max(2, (n / max) * 100)}%"></i>`).join('')}</div>
          <p class="muted" style="font-size:12.5px">Counted views only (one per viewer per video every 6 hours). Daily counts start from this release.</p>
          <h3 style="font-family:var(--display);margin:26px 0 10px">Top content</h3>
          ${a.top.length ? `<div class="table-wrap"><table class="table"><thead><tr><th>Title</th><th>Type</th><th>Views</th><th>Likes</th></tr></thead><tbody>${a.top.map((v) => `<tr><td><a href="${v.short ? '#/snips/' : '#/watch/'}${esc(v.id)}">${esc(v.title)}</a></td><td>${v.short ? 'Snip' : 'Video'}</td><td>${fmtFull(v.views)}</td><td>${fmtFull(v.likes)}</td></tr>`).join('')}</tbody></table></div>` : '<p class="muted">Nothing published yet.</p>'}
          <h3 style="font-family:var(--display);margin:26px 0 10px">Storage</h3><p class="muted">You are using ${a.storage.mineMb} MB of your ${a.storage.userQuotaMb} MB. WUNDERLAND TV as a whole: ${a.storage.usedMb} of ${a.storage.quotaMb} MB.</p>`;
      }).catch((e) => { body.innerHTML = `<p><b>${esc(e.message)}</b></p>`; });
    } else {
      const load = () => WT.store.reports().then((r) => {
        if (location.hash !== at) return;
        body.innerHTML = r.reports.length ? `<div class="table-wrap"><table class="table"><thead><tr><th>Video</th><th>Channel</th><th>Reason</th><th>Reports</th><th>When</th><th></th></tr></thead><tbody>${r.reports.map((x) => `<tr data-rid="${x.id}"><td><a href="${x.short ? '#/snips/' : '#/watch/'}${esc(x.videoId)}">${esc(x.title)}</a></td><td>${esc(x.channel)} <small class="muted">@${esc(x.handle)}</small></td><td>${esc(x.reason || '—')}</td><td>${x.count}</td><td>${fmtDate(x.created)}</td><td><div class="acts"><button class="btn sm" data-r="dismiss">Dismiss</button><button class="btn sm" data-r="remove">${icon('trash')} Remove video</button></div></td></tr>`).join('')}</tbody></table></div>` : WT.ui.empty({ compact: true, icon: 'flag', title: 'No open', em: 'reports.', text: 'Reports from viewers show up here for review.' });
      }).catch((e) => { body.innerHTML = `<p><b>${esc(e.message)}</b></p>`; });
      load();
      body.addEventListener('click', (e) => {
        const b = e.target.closest('[data-r]'); if (!b) return; const id = +b.closest('tr').dataset.rid; const act = b.dataset.r;
        const go = async () => { try { await WT.store.resolveReport(id, act); WT.toast(act === 'remove' ? 'Video removed' : 'Report dismissed'); if (act === 'remove') await WT.store.refresh(); load(); } catch (x) { WT.toast(x.message); } };
        if (act === 'remove') WT.ui.confirmBox('Remove this video?', 'It will be deleted for everyone, including its file. This can’t be undone.', 'Remove', go); else go();
      });
    }
    document.title = 'Studio — WUNDERLAND TV';
  }
  function editUpload(up) {
    let thumb = up.thumb; let frames = []; let changed = false;
    const m = WT.ui.modal('Video details', `<div class="up-grid"><div>
      <label class="field"><span>Title</span><input class="input" data-n maxlength="100" value="${esc(up.title)}"></label>
      <label class="field"><span>Description</span><textarea class="textarea" data-d maxlength="5000">${esc(up.desc)}</textarea></label>
      <div class="field"><span>Thumbnail</span><div class="thumbs-pick" data-tp><button type="button" class="on" style="background-image:url('${thumb}')" data-cur></button><label style="cursor:pointer"><button type="button" style="width:100%;height:100%;pointer-events:none">${icon('image')}<br>Upload</button><input type="file" accept="image/*" hidden></label><button type="button" data-regen>${icon('replay')}<br>Recapture frames</button></div></div>
      <div style="display:grid;grid-template-columns:1fr 1fr;gap:12px"><label class="field"><span>Visibility</span><select class="select" data-v>${['public', 'unlisted', 'private'].map((x) => `<option value="${x}" ${up.visibility === x ? 'selected' : ''}>${x[0].toUpperCase() + x.slice(1)}</option>`).join('')}</select></label>
      <label class="field"><span>Category</span><select class="select" data-c>${['Cinema', 'Animation', 'Sci-Fi', 'Nature', 'Trailers', 'Archive', 'Llamas', 'Behind the scenes', 'Music', 'Education'].map((c) => `<option ${c === up.cat ? 'selected' : ''}>${c}</option>`).join('')}</select></label></div>
      <label class="field"><span>Tags (comma separated)</span><input class="input" data-tg value="${esc((up.tags || []).join(', '))}"></label>
      <label class="check"><input type="checkbox" data-s ${up.short ? 'checked' : ''}> Snip (vertical, up to 90 seconds)</label></div>
      <div class="up-prev"><img data-prev src="${thumb}" style="width:100%;aspect-ratio:16/9;object-fit:cover;background:#111" alt=""><div class="meta"><span>File</span>${esc(up.fileName || '')}<span>Duration</span>${fmtTime(up.duration)}<span>Link</span><a class="ts" href="#/watch/${esc(up.id)}">#/watch/${esc(up.id)}</a></div></div></div>`, { wide: true, foot: '<button class="btn ghost" data-close>Cancel</button><button class="btn solid" data-ok>Save</button>' });
    const tp = m.q('[data-tp]'); const setThumb = (t) => { thumb = t; changed = true; m.q('[data-prev]').src = t; tp.querySelector('[data-cur]').style.backgroundImage = `url('${t}')`; };
    tp.querySelector('input').onchange = async (e) => { const f = e.target.files[0]; if (!f) return; try { setThumb(await imageFileToThumb(f)); } catch (x) { WT.toast(x.message); } };
    tp.addEventListener('click', async (e) => {
      if (e.target.closest('[data-regen]')) {
        let v; try { v = await probe(up.url); } catch (x) { WT.toast(x.message); return; }
        frames = await captureFrames(v, [0.15, 0.4, 0.65, 0.9], up.short && up.height > up.width); v.removeAttribute('src'); v.load();
        tp.querySelectorAll('[data-fr]').forEach((x) => x.remove());
        frames.forEach((f, i) => tp.insertAdjacentHTML('beforeend', `<button type="button" data-fr="${i}" style="background-image:url('${f}')"></button>`));
      }
      const fr = e.target.closest('[data-fr]'); if (fr) setThumb(frames[+fr.dataset.fr]);
    });
    const ok = m.q('[data-ok]');
    ok.onclick = async () => {
      const n = m.q('[data-n]').value.trim(); if (!n) return;
      const patch = { title: n, desc: m.q('[data-d]').value, visibility: m.q('[data-v]').value, cat: m.q('[data-c]').value, tags: m.q('[data-tg]').value, short: m.q('[data-s]').checked };
      if (changed && /^data:/.test(thumb)) patch.thumb = thumb;
      ok.disabled = true;
      try { await WT.store.updateVideo(up.id, patch); m.close(); WT.toast('Changes saved'); WT.route(); } catch (x) { ok.disabled = false; WT.toast(x.message); }
    };
  }

  /* ---------- SETTINGS ---------- */
  WT.views.settings = function (main) {
    const s = st().settings; const acc = WT.store.me(); const u = WT.store.U();
    const sw = (k, label, sub) => `<div class="set-row"><span>${label}${sub ? `<small>${sub}</small>` : ''}</span><input type="checkbox" class="switch" data-set="${k}" ${s[k] ? 'checked' : ''}></div>`;
    main.innerHTML = `<div class="page settings"><h1 class="page-title">Set<em>tings.</em></h1>
      <section class="set-sec"><div><h3>Account</h3><p>You sign in with your WUNDERLAND Account — the same one as WUNDERLAND Music. Your TV channel, subscriptions, history and playlists are separate from your music profile and follow you on every device.</p></div><div>
        ${acc ? `<div class="set-row"><span style="display:flex;gap:14px;align-items:center">${WT.ui.accHex(acc, 48)}<span><b style="font-family:var(--display)">${esc(acc.name)}</b><small>${esc(acc.handle)} · WUNDERLAND Account${acc.role === 'admin' ? ' · Admin' : ''}</small></span></span><span style="display:flex;gap:6px"><a class="btn sm" href="#/channel/${esc(acc.ch)}">Channel</a><a class="btn sm" href="${esc(WT.account.manageUrl())}" target="_blank" rel="noopener">Manage account</a><button class="btn sm" data-x="signout">Sign out</button></span></div>` : `<div class="set-row"><span>You are signed out.</span><span style="display:flex;gap:6px"><button class="btn solid sm" data-signin>Sign in</button><button class="btn sm" data-x="add">${icon('plus')} Create account</button></span></div>`}</div></section>
      <section class="set-sec"><div><h3>Appearance</h3><p>Pearl is the house style. Graphite is its dark counterpart. Appearance and playback settings are saved on this device.</p></div><div>
        <div class="theme-cards">${[['pearl', 'Pearl', ['#fdfdfb', '#e4e4e1', '#1c1c1c']], ['graphite', 'Graphite', ['#1a1a1a', '#343434', '#ececea']], ['device', 'Match device', ['#fdfdfb', '#1a1a1a', '#787878']]].map(([k, l, c]) => `<button data-theme-pick="${k}" class="${s.theme === k ? 'on' : ''}"><div class="sw">${c.map((x) => `<i style="background:${x}"></i>`).join('')}</div><b>${l}</b></button>`).join('')}</div>
        ${sw('grayscale', 'Monochrome thumbnails', 'Grayscale until hover — the Wunderland image treatment')}${sw('ticker', 'Home ticker', 'The scrolling ◆ marquee above the feed')}${sw('reduceMotion', 'Reduce motion', 'Disable animations and the ticker')}</div></section>
      <section class="set-sec"><div><h3>Playback</h3><p>Defaults for every video.</p></div><div>
        ${sw('autoplay', 'Autoplay next video')}${sw('captions', 'Always show subtitles when available')}${sw('hoverPreview', 'Inline playback on hover', 'Preview videos in the feed after hovering')}
        <div class="set-row"><span>Default playback speed</span><select class="select" data-speed style="width:140px">${[0.5, 0.75, 1, 1.25, 1.5, 2].map((x) => `<option value="${x}" ${s.speed === x ? 'selected' : ''}>${x === 1 ? 'Normal' : x + '×'}</option>`).join('')}</select></div>
        <div class="set-row"><span>Keyboard shortcuts</span><button class="btn sm" data-shortcuts>${icon('keyboard')} View</button></div></div></section>
      <section class="set-sec"><div><h3>Privacy</h3><p>Your history and searches are private to your account.</p></div><div>
        ${u ? `<div class="set-row"><span>Watch history<small>${u.history.length} videos</small></span><span style="display:flex;gap:6px"><button class="btn sm" data-x="pausehist">${u.historyPaused ? 'Resume' : 'Pause'}</button><button class="btn sm" data-x="clearhist">Clear</button></span></div>
        <div class="set-row"><span>Search history<small>${u.searches.length} searches</small></span><button class="btn sm" data-x="clearsearch">Clear</button></div>
        <div class="set-row"><span>“Not interested” videos<small>${u.hidden.length} hidden</small></span><button class="btn sm" data-x="unhide">Restore</button></div>` : '<p class="muted">Sign in to manage history.</p>'}</div></section>
      ${acc ? `<section class="set-sec"><div><h3>Data</h3><p>Download your WUNDERLAND TV data, or delete your TV channel (videos and files, comments, playlists, history). Your WUNDERLAND Account (email, password, music profile) is managed on <a href="${esc(WT.account.manageUrl())}" target="_blank" rel="noopener">music.wunderland.gg/account</a> — deleting it there also deletes your TV channel.</p></div><div>
        <div class="set-row"><span>Export my data (JSON)</span><button class="btn sm" data-x="export">${icon('download')} Export</button></div>
        <div class="set-row"><span>Delete TV channel<small>This can’t be undone.</small></span><button class="btn sm" data-x="delacc">${icon('trash')} Delete channel</button></div></div></section>` : ''}${WT.footer()}</div>`;
    main.addEventListener('change', (e) => {
      const k = e.target.dataset.set; if (k) { s[k] = e.target.checked; WT.store.save(); WT.applyTheme(); if (k === 'ticker' || k === 'autoplay') WT.emit('autoplay'); WT.toast('Saved'); }
      if (e.target.matches('[data-speed]')) { s.speed = +e.target.value; WT.store.save(); if (WT.player.current) WT.player.video.playbackRate = s.speed; WT.toast('Default speed saved'); }
    });
    main.addEventListener('click', (e) => {
      const t = e.target.closest('[data-theme-pick]'); if (t) { s.theme = t.dataset.themePick; WT.store.save(); WT.applyTheme(); WT.route(); return; }
      const b = e.target.closest('[data-x]'); if (!b) return; const x = b.dataset.x;
      if (x === 'signout') WT.store.signOut().then(() => { WT.emit('account'); WT.toast('Signed out'); }, (err) => WT.toast(err.message));
      if (x === 'add') WT.ui.newAccount();
      if (x === 'pausehist') { WT.store.setHistoryPaused(!u.historyPaused); WT.route(); }
      if (x === 'clearhist') WT.ui.confirmBox('Clear watch history?', 'All watch history for this account will be removed.', 'Clear', () => { WT.store.clearHistory(); WT.route(); });
      if (x === 'clearsearch') { WT.store.clearSearches(); WT.route(); }
      if (x === 'unhide') { WT.store.unhideAll(); WT.route(); WT.toast('Hidden videos restored'); }
      if (x === 'export') { const a = document.createElement('a'); a.href = WT.store.apiUrl('/api/me/export'); a.target = '_blank'; a.rel = 'noopener'; a.download = 'wunderland-tv-data.json'; document.body.appendChild(a); a.click(); a.remove(); }
      if (x === 'delacc') {
        const m = WT.ui.modal('Delete TV channel', `<p style="margin:0 0 14px;color:var(--ink-2);line-height:1.6">This permanently deletes the WUNDERLAND TV channel <b>${esc(acc.name)}</b> (${esc(acc.handle)}): every video and Snip and their files, your comments, playlists, subscriptions and history. Your WUNDERLAND Account and music profile are not affected. Type DELETE to confirm.</p><label class="field"><span>Type DELETE</span><input class="input" autocomplete="off" data-pw></label><p data-err style="margin:0;font-weight:600;min-height:1.2em"></p>`, { foot: '<button class="btn ghost" data-close>Cancel</button><button class="btn solid" data-ok>Delete forever</button>' });
        const ok = m.q('[data-ok]');
        ok.onclick = async () => { const pw = m.q('[data-pw]').value.trim(); if (pw !== 'DELETE') { m.q('[data-pw]').focus(); return; } ok.disabled = true; try { WT.player.stop(); await WT.store.deleteAccount(); m.close(); WT.toast('Your TV channel was deleted'); WT.emit('account'); WT.go('#/'); } catch (err) { ok.disabled = false; m.q('[data-err]').textContent = err.message; } };
      }
    });
    document.title = 'Settings — WUNDERLAND TV';
  };
})(window.WT);
