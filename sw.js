/* WUNDERLAND TV 3.0 service worker. App shell, plus videos the viewer saved for offline. */
const SHELL = 'wt-shell-3.2.0';
const MEDIA = 'wt-media-3.2.0';
const APP = [
  '/',
  '/index.html',
  '/offline.html',
  '/manifest.webmanifest',
  '/css/style.css?v=3.2.0',
  '/css/v3.css?v=3.2.0',
  '/assets/fonts/fonts.css',
  '/assets/favicon.svg',
  '/assets/apple-touch-icon.png',
  '/js/logic.js?v=3.2.0',
  '/js/demo.js?v=3.2.0',
  '/js/bridge.js?v=3.2.0',
  '/js/v3.js?v=3.2.0',
  '/js/discover.js?v=3.2.0',
  '/js/core.js?v=3.2.0',
  '/js/app.js?v=3.2.0',
  '/js/store.js?v=3.2.0',
  '/js/player.js?v=3.2.0',
  '/js/ui.js?v=3.2.0',
  '/js/views1.js?v=3.2.0',
  '/js/views2.js?v=3.2.0',
  '/js/views3.js?v=3.2.0',
];

self.addEventListener('install', (event) => {
  event.waitUntil(caches.open(SHELL).then((cache) => cache.addAll(APP)).then(() => self.skipWaiting()));
});

self.addEventListener('activate', (event) => {
  event.waitUntil(caches.keys().then((keys) => Promise.all(keys.filter((k) => k !== SHELL && k !== MEDIA).map((k) => caches.delete(k)))).then(() => self.clients.claim()));
});

self.addEventListener('fetch', (event) => {
  const req = event.request;
  if (req.method !== 'GET') return;
  const url = new URL(req.url);
  if (url.origin !== self.location.origin) {
    event.respondWith(caches.open(MEDIA).then((cache) => cache.match(req).then((hit) => hit || fetch(req))));
    return;
  }
  event.respondWith(fetch(req).then((res) => {
    const copy = res.clone();
    caches.open(SHELL).then((cache) => cache.put(req, copy)).catch(() => {});
    return res;
  }).catch(() => caches.match(req).then((hit) => hit || (req.mode === 'navigate' ? caches.match('/offline.html') : Promise.reject()))));
});
