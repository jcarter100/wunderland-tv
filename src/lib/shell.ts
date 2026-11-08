import fs from 'fs';
import path from 'path';
import crypto from 'crypto';

/** Absolute public URL used for canonical/OG tags and share links (defaults to the production domain). */
export const PUBLIC_URL = (process.env.PUBLIC_URL || 'https://tv.wunderland.gg').replace(/\/$/, '') + '/';

const SCRIPTS = ['captions', 'core', 'store', 'ui', 'player', 'comments', 'views1', 'views2', 'views3', 'app'];

let cached: { html: string; etag: string } | null = null;

/** Content hash of the front-end files, used as a cache-busting query string. */
function assetVersion() {
  const h = crypto.createHash('sha1');
  const pub = path.join(process.cwd(), 'public');
  for (const f of [...SCRIPTS.map((s) => `js/${s}.js`), 'css/style.css']) {
    try { h.update(fs.readFileSync(path.join(pub, f))); } catch { h.update(f); }
  }
  return h.digest('hex').slice(0, 10);
}

/** The single-page app shell (the WUNDERLAND TV front-end in public/ renders everything client-side). */
export function shell() {
  if (cached && process.env.NODE_ENV === 'production') return cached;
  const v = assetVersion();
  const esc = (s: string) => s.replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]!);
  const url = esc(PUBLIC_URL);
  const html = `<!doctype html>
<html lang="en" data-theme="pearl">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover">
<title>WUNDERLAND TV</title>
<meta name="description" content="WUNDERLAND TV — the Wunderland video platform. Everything you need to watch, nothing you don't.">
<meta name="application-name" content="WUNDERLAND TV">
<meta name="apple-mobile-web-app-title" content="WUNDERLAND TV">
<meta name="theme-color" content="#f3f3f1">
<link rel="canonical" href="${url}">
<meta property="og:type" content="website">
<meta property="og:site_name" content="WUNDERLAND TV">
<meta property="og:title" content="WUNDERLAND TV">
<meta property="og:description" content="The Wunderland video platform. Films, shorts and channels — precision, delivered.">
<meta property="og:url" content="${url}">
<meta property="og:image" content="${url}assets/og-image.jpg">
<meta property="og:image:width" content="1200">
<meta property="og:image:height" content="630">
<meta name="twitter:card" content="summary_large_image">
<meta name="twitter:title" content="WUNDERLAND TV">
<meta name="twitter:description" content="The Wunderland video platform.">
<meta name="twitter:image" content="${url}assets/og-image.jpg">
<link rel="icon" href="/assets/favicon.svg" type="image/svg+xml">
<link rel="alternate icon" href="/favicon.ico" sizes="32x32">
<link rel="apple-touch-icon" href="/assets/apple-touch-icon.png">
<link rel="stylesheet" href="/assets/fonts/fonts.css">
<link rel="stylesheet" href="/css/style.css?v=${v}">
</head>
<body>
<header class="topbar" id="topbar"></header>
<nav class="sidebar" id="sidebar" aria-label="Main"></nav>
<div class="scrim" id="scrim"></div>
<main class="main" id="main"></main>
<div id="player-holder" aria-hidden="true"></div>
<aside class="mini" id="mini" aria-label="Miniplayer">
  <div class="mini-slot"></div>
  <div class="mini-info"><div><b></b><small></small></div>
    <button class="icon-btn mini-expand" aria-label="Expand" title="Expand"></button>
    <button class="icon-btn mini-close" aria-label="Close" title="Close"></button>
  </div>
</aside>
<div class="toasts" id="toasts" aria-live="polite"></div>
<noscript><p style="padding:100px 24px;font-family:sans-serif">WUNDERLAND TV needs JavaScript.</p></noscript>
<script>window.WT_CONFIG = ${JSON.stringify({ siteUrl: PUBLIC_URL }).replace(/</g, '\\u003c')};</script>
${SCRIPTS.map((s) => `<script src="/js/${s}.js?v=${v}"></script>`).join('\n')}
</body>
</html>`;
  cached = { html, etag: `"${v}"` };
  return cached;
}
