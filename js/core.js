/* WUNDERLAND TV core: helpers, icons, site identity. */
window.WT = window.WT || {};
(function (WT) {
  const $ = (s, r = document) => r.querySelector(s);
  const $$ = (s, r = document) => Array.from(r.querySelectorAll(s));
  const esc = (s) => String(s == null ? '' : s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const h = (html) => { const t = document.createElement('template'); t.innerHTML = html.trim(); return t.content.firstElementChild; };
  const uid = (p = 'id') => p + '_' + Math.random().toString(36).slice(2, 9) + Date.now().toString(36).slice(-4);
  const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
  const DAY = 86400000;

  function fmtTime(s) {
    s = Math.max(0, Math.floor(s || 0));
    const hh = Math.floor(s / 3600), mm = Math.floor((s % 3600) / 60), ss = s % 60;
    return (hh ? hh + ':' + String(mm).padStart(2, '0') : mm) + ':' + String(ss).padStart(2, '0');
  }
  function fmtCount(n) {
    n = Math.max(0, Math.round(n || 0));
    if (n < 1000) return String(n);
    if (n < 1e6) return (n < 1e4 ? (n / 1e3).toFixed(1).replace(/\.0$/, '') : Math.floor(n / 1e3)) + 'K';
    if (n < 1e9) return (n < 1e7 ? (n / 1e6).toFixed(1).replace(/\.0$/, '') : Math.floor(n / 1e6)) + 'M';
    return (n / 1e9).toFixed(1).replace(/\.0$/, '') + 'B';
  }
  const fmtFull = (n) => Math.round(n || 0).toLocaleString('en-US');
  function ago(ts) {
    const s = Math.max(1, (Date.now() - ts) / 1000);
    const units = [['year', 31536000], ['month', 2592000], ['week', 604800], ['day', 86400], ['hour', 3600], ['minute', 60], ['second', 1]];
    for (const [u, v] of units) if (s >= v) { const n = Math.floor(s / v); return n + ' ' + u + (n > 1 ? 's' : '') + ' ago'; }
    return 'just now';
  }
  const fmtDate = (ts) => new Date(ts).toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' });
  function hashStr(s) { let x = 2166136261; for (let i = 0; i < s.length; i++) { x ^= s.charCodeAt(i); x = Math.imul(x, 16777619); } return x >>> 0; }
  function rng(seed) { let a = typeof seed === 'number' ? seed : hashStr(String(seed)); return () => { a |= 0; a = (a + 0x6D2B79F5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }
  function parseTs(str) { const p = str.split(':').map(Number); return p.reduce((a, b) => a * 60 + b, 0); }
  function linkify(text, withTs = true) {
    let out = esc(text);
    out = out.replace(/(https?:\/\/[^\s<]+)/g, '<a href="$1" target="_blank" rel="noopener" class="ts">$1</a>');
    if (withTs) out = out.replace(/(^|[\s(])((?:\d{1,2}:)?\d{1,2}:\d{2})(?=[\s).,!?]|$)/gm, (m, pre, t) => `${pre}<a class="ts" data-seek="${parseTs(t)}">${t}</a>`);
    out = out.replace(/(^|\s)#(\w+)/g, '$1<a class="ts" href="#/results?q=%23$2">#$2</a>');
    return out;
  }
  function parseChapters(desc, duration) {
    const lines = String(desc || '').split('\n'); const ch = [];
    for (const l of lines) { const m = l.match(/^\s*((?:\d{1,2}:)?\d{1,2}:\d{2})\s+[-–—]?\s*(.+)$/); if (m) ch.push({ t: parseTs(m[1]), title: m[2].trim() }); }
    const valid = ch.filter((c) => !duration || c.t < duration).sort((a, b) => a.t - b.t);
    return valid.length >= 2 ? valid : [];
  }

  /* ---------- icons (original line set, 24px grid) ---------- */
  const P = {
    menu: 'M3 6h18M3 12h18M3 18h18', search: 'M10.5 17a6.5 6.5 0 1 0 0-13 6.5 6.5 0 0 0 0 13zM15.5 15.5 21 21', close: 'M5 5l14 14M19 5 5 19',
    home: 'M3 11 12 4l9 7M5 10v10h5v-6h4v6h5V10', shorts: 'M8 3h8l3 5-7 13L5 8zM10 9.5v5l4-2.5z', subs: 'M4 6h16M5 3h14M3 9h18v12H3zM10 12v6l5-3z',
    library: 'M4 4h4v16H4zM10 4h4v16h-4zM16 5l3.5-1 3 15.5-3.5 1z', history: 'M3 12a9 9 0 1 0 3-6.7L3 8M3 3v5h5M12 7v5l3.5 2', clock: 'M12 21a9 9 0 1 0 0-18 9 9 0 0 0 0 18zM12 7v5l3.5 2',
    like: 'M7 10v11H3V10zM7 10l4-7c1.7 0 2.5 1 2.2 2.6L12.6 9H19c1.2 0 2 1 1.8 2.2l-1.3 7.6c-.2 1.2-1.1 2.2-2.4 2.2H7', dislike: 'M17 14V3h4v11zM17 14l-4 7c-1.7 0-2.5-1-2.2-2.6l.6-3.4H5c-1.2 0-2-1-1.8-2.2l1.3-7.6C4.7 4 5.6 3 6.9 3H17',
    list: 'M3 6h12M3 12h12M3 18h8M17 14v8M13 18h8', playlist: 'M3 6h13M3 11h13M3 16h8M15 14v7l6-3.5z', upload: 'M12 16V4M6 10l6-6 6 6M4 20h16', plus: 'M12 5v14M5 12h14',
    bell: 'M6 16V11a6 6 0 1 1 12 0v5l2 2H4zM10 21h4', belloff: 'M6 16V11a6 6 0 0 1 9.5-4.9M18 11v5l2 2H8M10 21h4M3 3l18 18', bellall: 'M6 16V11a6 6 0 1 1 12 0v5l2 2H4zM10 21h4M2 8c.5-2 1.5-3.5 3-5M22 8c-.5-2-1.5-3.5-3-5',
    play: 'M7 4v16l13-8z', pause: 'M7 4h3.5v16H7zM13.5 4H17v16h-3.5z', next: 'M5 4v16l10-8zM18 4v16', prev: 'M19 4v16L9 12zM6 4v16', replay: 'M4 12a8 8 0 1 0 2.5-5.8L4 8.5M4 4v4.5h4.5',
    vol: 'M4 9h4l5-4v14l-5-4H4zM16.5 8.5a5 5 0 0 1 0 7M19 6a8.5 8.5 0 0 1 0 12', vollow: 'M4 9h4l5-4v14l-5-4H4zM16.5 8.5a5 5 0 0 1 0 7', mute: 'M4 9h4l5-4v14l-5-4H4zM16 9l6 6M22 9l-6 6',
    cc: 'M3 5h18v14H3zM10.5 10.2A2.5 2.5 0 1 0 10.5 14M17.5 10.2A2.5 2.5 0 1 0 17.5 14', gear: 'M12 15a3 3 0 1 0 0-6 3 3 0 0 0 0 6zM19.4 13a7.6 7.6 0 0 0 0-2l2-1.6-2-3.4-2.4 1a7.7 7.7 0 0 0-1.7-1L15 3.4h-4l-.4 2.6a7.7 7.7 0 0 0-1.7 1l-2.4-1-2 3.4 2 1.6a7.6 7.6 0 0 0 0 2l-2 1.6 2 3.4 2.4-1c.5.4 1.1.8 1.7 1l.4 2.6h4l.4-2.6c.6-.2 1.2-.6 1.7-1l2.4 1 2-3.4z',
    mini: 'M3 5h18v14H3zM12 12h7v5h-7z', theater: 'M2 7h20v10H2z', theaterx: 'M5 7h14v10H5z', fs: 'M3 9V3h6M15 3h6v6M21 15v6h-6M9 21H3v-6', fsx: 'M9 3v6H3M21 9h-6V3M15 21v-6h6M3 15h6v6',
    share: 'M14 5l7 7-7 7M21 12H10a7 7 0 0 0-7 7', save: 'M3 6h12M3 11h12M3 16h8M18 13v8M14 17h8', more: 'M12 5.5h.01M12 12h.01M12 18.5h.01', moreh: 'M5.5 12h.01M12 12h.01M18.5 12h.01',
    trash: 'M4 7h16M9 7V4h6v3M6 7l1 13h10l1-13M10 11v6M14 11v6', edit: 'M4 20h4L19 9l-4-4L4 16zM14 6l4 4', sort: 'M3 6h18M6 12h12M10 18h4', filter: 'M3 5h18l-7 8v6l-4 2v-8z',
    check: 'M4 12.5 9.5 18 20 6', chevd: 'M6 9l6 6 6-6', chevu: 'M6 15l6-6 6 6', chevr: 'M9 6l6 6-6 6', chevl: 'M15 6l-6 6 6 6', grip: 'M9 6h.01M15 6h.01M9 12h.01M15 12h.01M9 18h.01M15 18h.01',
    shuffle: 'M3 7h4l10 10h4M3 17h4l3-3M14 10l3-3h4M18 4l3 3-3 3M18 14l3 3-3 3', loop: 'M17 3l3 3-3 3M4 12V9a3 3 0 0 1 3-3h13M7 21l-3-3 3-3M20 12v3a3 3 0 0 1-3 3H4',
    user: 'M12 12a4 4 0 1 0 0-8 4 4 0 0 0 0 8zM4 21a8 8 0 0 1 16 0', users: 'M9 11a3.5 3.5 0 1 0 0-7 3.5 3.5 0 0 0 0 7zM2 20a7 7 0 0 1 14 0M16 4a3.5 3.5 0 0 1 0 7M18 14a6 6 0 0 1 4 6', signout: 'M15 4h5v16h-5M10 8l-4 4 4 4M6 12h11',
    moon: 'M20 14.5A8.5 8.5 0 1 1 9.5 4 7 7 0 0 0 20 14.5z', keyboard: 'M2 6h20v12H2zM6 10h.01M10 10h.01M14 10h.01M18 10h.01M7 14h10', studio: 'M3 4h18v12H3zM8 20h8M12 16v4M10 8v4l3.5-2z',
    film: 'M3 4h18v16H3zM7 4v16M17 4v16M3 8h4M3 12h4M3 16h4M17 8h4M17 12h4M17 16h4', flag: 'M5 21V4M5 4h12l-2 4 2 4H5', note: 'M9 18V5l11-2v13M9 18a3 3 0 1 1-6 0 3 3 0 0 1 6 0zM20 16a3 3 0 1 1-6 0 3 3 0 0 1 6 0z', remix: 'M4 7h12l-3-3M20 17H8l3 3M16 7l4 0M8 17H4', link: 'M10 14a4 4 0 0 0 5.7 0l3-3a4 4 0 0 0-5.7-5.7l-1 1M14 10a4 4 0 0 0-5.7 0l-3 3a4 4 0 0 0 5.7 5.7l1-1',
    mail: 'M3 5h18v14H3zM3 6l9 7 9-7', code: 'M8 7l-5 5 5 5M16 7l5 5-5 5M14 4l-4 16', pin: 'M9 3h6l-1 6 4 3v2H6v-2l4-3zM12 14v7', heart: 'M12 20s-8-4.8-8-10.5A4.5 4.5 0 0 1 12 7a4.5 4.5 0 0 1 8 2.5C20 15.2 12 20 12 20z',
    comment: 'M3 4h18v13H8l-5 4z', reply: 'M9 7 4 12l5 5M4 12h11a5 5 0 0 1 5 5v2', image: 'M3 4h18v16H3zM3 16l5-5 5 5 3-3 5 5M15.5 9a1.5 1.5 0 1 0 0-.01', eye: 'M2 12s3.5-7 10-7 10 7 10 7-3.5 7-10 7S2 12 2 12zM12 15a3 3 0 1 0 0-6 3 3 0 0 0 0 6z',
    eyeoff: 'M3 3l18 18M10.6 5.1A10 10 0 0 1 12 5c6.5 0 10 7 10 7a17 17 0 0 1-3.2 4.1M6.6 6.6C3.8 8.4 2 12 2 12s3.5 7 10 7a9.8 9.8 0 0 0 5.4-1.6M9.9 9.9a3 3 0 0 0 4.2 4.2', lock: 'M5 11h14v10H5zM8 11V7a4 4 0 0 1 8 0v4',
    globe: 'M12 21a9 9 0 1 0 0-18 9 9 0 0 0 0 18zM3 12h18M12 3c3 3.5 3 14.5 0 18M12 3c-3 3.5-3 14.5 0 18', hide: 'M4 4l16 16M12 21a9 9 0 1 0 0-18 9 9 0 0 0 0 18z', info: 'M12 21a9 9 0 1 0 0-18 9 9 0 0 0 0 18zM12 11v6M12 7.5h.01',
    trend: 'M3 17l6-6 4 4 8-8M15 7h6v6', spark: 'M12 3v4M12 17v4M3 12h4M17 12h4M6 6l2.5 2.5M15.5 15.5 18 18M6 18l2.5-2.5M15.5 8.5 18 6', speed: 'M12 20a8 8 0 1 1 8-8M12 12l4-4M19 17l3 0M17.5 20.5l1.5-2',
    download: 'M12 4v12M6 10l6 6 6-6M4 20h16', queue: 'M3 6h14M3 11h14M3 16h7M14 15l7 3.5-7 3.5z', up: 'M12 19V5M6 11l6-6 6 6', down: 'M12 5v14M6 13l6 6 6-6', hex: 'M7.5 3h9l4.5 9-4.5 9h-9L3 12z',
    pip: 'M3 5h18v14H3zM13 11h6v6h-6z',
  };
  const icon = (n, cls = '') => `<svg class="i ${cls}" viewBox="0 0 24 24" aria-hidden="true"><path d="${P[n] || P.hex}"/></svg>`;
  const logoMark = () => `<svg class="logo-mark" viewBox="0 0 40 40" aria-hidden="true"><defs><linearGradient id="lg-hex" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#fdfdfb"/><stop offset=".55" stop-color="#bdbdb9"/><stop offset="1" stop-color="#efefec"/></linearGradient></defs><path d="M10 3h20l10 17-10 17H10L0 20z" fill="url(#lg-hex)" stroke="#6f6f6c" stroke-width="1"/><path d="M16 13v14l12-7z" fill="#1c1c1c"/></svg>`;
  const verified = () => `<svg class="verified" viewBox="0 0 24 24" aria-label="Verified"><path d="M7.5 2h9l4.5 10-4.5 10h-9L3 12z" fill="currentColor"/><path d="M8 12.5l2.7 2.7L16.5 9" stroke="var(--bg)" stroke-width="2" fill="none"/></svg>`;

  /* ---------- site identity ---------- */
  WT.VERSION = '3.2.0';
  WT.SITE = { name: 'WUNDERLAND TV', url: (window.WT_CONFIG && window.WT_CONFIG.siteUrl) || location.origin + '/' };
  // absolute, canonical link for sharing (hash routes); the app itself keeps using relative paths
  WT.shareURL = (hash) => WT.SITE.url + (hash ? (hash[0] === '#' ? hash : '#' + hash) : '');
  WT.u = { $, $$, esc, h, uid, clamp, fmtTime, fmtCount, fmtFull, ago, fmtDate, hashStr, rng, linkify, parseChapters, parseTs, icon, logoMark, verified, DAY };
})(window.WT);
