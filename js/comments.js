/* WUNDERLAND TV comments: add, reply, like/dislike, sort, edit/delete own, pin & heart (on your own videos). */
(function (WT) {
  const { esc, icon, fmtCount, ago, linkify, h } = WT.u;
  WT.comments = {};
  WT.comments.render = function (root, vid, opts = {}) {
    const state = { sort: 'top', open: new Set(), replyTo: null };
    root.dataset.seekVid = vid;
    const v = WT.store.getVideo(vid);
    const isOwner = () => v && !v.seed && v.owner === WT.store.S.current;

    function sorted(list) {
      const top = list.filter((c) => !c.parent);
      top.sort((a, b) => (b.pinned - a.pinned) || (state.sort === 'new' ? b.ts - a.ts : (b.likesShown - a.likesShown) || (b.ts - a.ts)));
      return top;
    }
    function authorLine(c) {
      const acc = WT.store.me();
      const own = c.author.ch && v && c.author.ch === v.ch;
      const name = own ? `<a href="#/channel/${esc(c.author.ch)}" class="own">${esc(c.author.handle)}</a>` : c.author.ch ? `<a href="#/channel/${esc(c.author.ch)}">${esc(c.author.handle)}</a>` : `<span>${esc(c.author.handle)}</span>`;
      return `<div class="c-author">${name}<small>${ago(c.ts)}${c.edited ? ' (edited)' : ''}</small></div>`;
    }
    function one(c, all) {
      const replies = all.filter((r) => r.parent === c.id).sort((a, b) => a.ts - b.ts);
      const mine = WT.store.me() && c.author.acc === WT.store.S.current;
      const ch = v ? WT.store.getChannel(v.ch) : null;
      const avatar = c.author.ch && WT.store.getChannel(c.author.ch) ? WT.ui.chHex(WT.store.getChannel(c.author.ch), c.parent ? 26 : 40) : WT.ui.hex(c.author.mono, ['', 'mid', 'dark'][WT.u.hashStr(c.author.handle) % 3], c.parent ? 26 : 40);
      return `<div class="c ${c.parent ? 'reply' : ''}" data-cid="${esc(c.id)}">${avatar}<div class="c-body">
        ${c.pinned ? `<div class="c-pin">${icon('pin')} Pinned by ${esc(ch ? ch.handle : '')}</div>` : ''}
        ${authorLine(c)}
        <div class="c-text">${linkify(c.text)}</div>
        <div class="c-actions">
          <button class="icon-btn ${c.vote === 1 ? 'on' : ''}" data-c="like" aria-label="Like">${icon('like')}</button><span class="n">${c.likesShown ? fmtCount(c.likesShown) : ''}</span>
          <button class="icon-btn ${c.vote === -1 ? 'on' : ''}" data-c="dislike" aria-label="Dislike">${icon('dislike')}</button>
          ${c.hearted && ch ? `<span class="c-heart" title="♥ by ${esc(ch.name)}">${WT.ui.chHex(ch, 20)}${icon('heart', 'fill')}</span>` : ''}
          <button class="btn ghost sm" data-c="reply">Reply</button>
        </div>
        <div class="c-replyform"></div>
        ${!c.parent && replies.length ? `<button class="c-replies-toggle" data-c="toggle">${icon(state.open.has(c.id) ? 'chevu' : 'chevd')} ${replies.length} ${replies.length > 1 ? 'replies' : 'reply'}</button>
          <div class="c-replies ${state.open.has(c.id) ? '' : 'hidden'}">${replies.map((r) => one(r, all)).join('')}</div>` : ''}
        <button class="icon-btn sm kebab" data-c="menu" aria-label="Comment actions" ${mine || isOwner() ? '' : 'hidden'}>${icon('more')}</button>
      </div></div>`;
    }
    function form(placeholder, value = '', submitLabel = 'Comment') {
      return `<div class="c-new">${WT.ui.accHex(WT.store.me(), 40)}<div class="c-form"><textarea class="c-input" rows="1" placeholder="${esc(placeholder)}">${esc(value)}</textarea><div class="c-form-actions hidden"><button class="btn ghost sm" data-f="cancel">Cancel</button><button class="btn solid sm" data-f="submit" disabled>${esc(submitLabel)}</button></div></div></div>`;
    }
    function wireForm(box, onSubmit, onCancel, autofocus) {
      const ta = box.querySelector('textarea'), act = box.querySelector('.c-form-actions'), sub = box.querySelector('[data-f=submit]');
      const grow = () => { ta.style.height = 'auto'; ta.style.height = ta.scrollHeight + 'px'; sub.disabled = !ta.value.trim(); };
      ta.addEventListener('focus', () => { if (!WT.ui.requireAuth('Sign in to join the conversation.')) { ta.blur(); return; } act.classList.remove('hidden'); });
      ta.addEventListener('input', grow);
      ta.addEventListener('keydown', (e) => { if (e.key === 'Enter' && (e.ctrlKey || e.metaKey) && ta.value.trim()) sub.click(); });
      box.querySelector('[data-f=cancel]').onclick = () => { ta.value = ''; grow(); act.classList.add('hidden'); onCancel && onCancel(); };
      sub.onclick = () => { const t = ta.value.trim(); if (!t) return; onSubmit(t); };
      if (autofocus) { act.classList.remove('hidden'); setTimeout(() => { ta.focus(); ta.setSelectionRange(ta.value.length, ta.value.length); grow(); }, 0); }
    }
    function paint() {
      const all = WT.store.commentsFor(vid);
      const top = sorted(all);
      root.innerHTML = `<div class="c-head"><h2>${fmtCount(all.length)} Comments</h2><button class="btn ghost sm" data-sort>${icon('sort')} Sort by: ${state.sort === 'top' ? 'Top' : 'Newest'}</button></div>
        <div class="c-newwrap">${form('Add a comment…')}</div>
        <div class="c-list">${top.map((c) => one(c, all)).join('')}</div>`;
      wireForm(root.querySelector('.c-newwrap'), (t) => { WT.store.addComment(vid, t); state.sort = 'new'; paint(); WT.toast('Comment posted'); simulateHeart(vid); });
    }
    function simulateHeart(vid) {
      const vv = WT.store.getVideo(vid); if (!vv || !vv.seed) return;
      const mine = (WT.store.S.comments[vid] || []).filter((c) => c.author.acc === WT.store.S.current);
      const c = mine[mine.length - 1]; if (!c) return;
      setTimeout(() => {
        if (!(WT.store.S.comments[vid] || []).find((x) => x.id === c.id)) return;
        WT.store.S.hearts[c.id] = true; WT.store.save();
        const ch = WT.store.getChannel(vv.ch);
        WT.store.pushNotif({ chId: vv.ch, vid, text: `<b>${esc(ch.name)}</b> hearted your comment: “${esc(c.text.slice(0, 60))}”` });
        if (root.isConnected) paint();
      }, 7000);
    }
    root.addEventListener('click', (e) => {
      if (e.target.closest('[data-sort]')) {
        WT.ui.menu(e.target.closest('[data-sort]'), `<button data-act="top">Top comments${state.sort === 'top' ? `<span class="tick">${icon('check')}</span>` : ''}</button><button data-act="new">Newest first${state.sort === 'new' ? `<span class="tick">${icon('check')}</span>` : ''}</button>`, { alignLeft: true, onAct: (a) => { state.sort = a; paint(); } });
        return;
      }
      const b = e.target.closest('[data-c]'); if (!b) return;
      const cEl = b.closest('[data-cid]'); const id = cEl.dataset.cid; const a = b.dataset.c;
      const all = WT.store.commentsFor(vid); const c = all.find((x) => x.id === id);
      if (a === 'toggle') { state.open.has(id) ? state.open.delete(id) : state.open.add(id); paint(); return; }
      if (a === 'like' || a === 'dislike') { if (!WT.ui.requireAuth('Sign in to rate comments.')) return; WT.store.voteComment(id, a === 'like' ? 1 : -1); paint(); return; }
      if (a === 'reply') {
        if (!WT.ui.requireAuth('Sign in to reply.')) return;
        const box = cEl.querySelector('.c-replyform'); if (box.innerHTML) { box.innerHTML = ''; return; }
        const parent = c.parent || c.id;
        box.innerHTML = form('Add a reply…', c.parent ? c.author.handle + ' ' : '', 'Reply');
        box.querySelector('.c-new .hex').style.setProperty('--s', '26px');
        wireForm(box, (t) => { WT.store.addComment(vid, t, parent); state.open.add(parent); paint(); WT.toast('Reply posted'); }, () => { box.innerHTML = ''; }, true);
        return;
      }
      if (a === 'menu') {
        const mine = c.author.acc === WT.store.S.current;
        let html = '';
        if (isOwner() && !c.parent) html += `<button data-act="pin">${icon('pin')}<span>${c.pinned ? 'Unpin' : 'Pin'}</span></button><button data-act="heart">${icon('heart')}<span>${c.hearted ? 'Remove heart' : 'Heart'}</span></button>`;
        if (mine) html += `<button data-act="edit">${icon('edit')}<span>Edit</span></button>`;
        if (mine || isOwner()) html += `<button data-act="del">${icon('trash')}<span>Delete</span></button>`;
        WT.ui.menu(b, html, { onAct: (act) => {
          if (act === 'del') WT.ui.confirmBox('Delete comment', 'Delete your comment permanently?', 'Delete', () => { WT.store.deleteComment(vid, id); paint(); WT.toast('Comment deleted'); });
          if (act === 'pin') { if (c.pinned) WT.store.S.pins[vid] = null; else WT.store.S.pins[vid] = id; WT.store.save(); paint(); WT.toast(c.pinned ? 'Comment unpinned' : 'Comment pinned'); }
          if (act === 'heart') { WT.store.S.hearts[id] = !c.hearted; WT.store.save(); paint(); }
          if (act === 'edit') {
            const txt = cEl.querySelector(':scope > .c-body > .c-text');
            txt.innerHTML = ''; const f = h(form('Edit comment', c.text, 'Save')); txt.appendChild(f);
            wireForm(f, (t) => { WT.store.editComment(vid, id, t); paint(); }, () => paint(), true);
          }
        } });
      }
    });
    paint();
    return { paint };
  };
})(window.WT);
