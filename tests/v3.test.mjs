import test from 'node:test';
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
import { readFileSync } from 'node:fs';

const require = createRequire(import.meta.url);
const L = require('../js/logic.js');

const NOW = Date.parse('2026-12-11T18:00:00Z');

test('displayed version matches package, changelog and index', () => {
  assert.equal(L.VERSION, '3.1.0');
  const pkg = JSON.parse(readFileSync(new URL('../package.json', import.meta.url), 'utf8'));
  assert.equal(pkg.version, '3.1.0');
  const log = readFileSync(new URL('../CHANGELOG.md', import.meta.url), 'utf8');
  assert.match(log, /## 3\.1\.0/);
  const html = readFileSync(new URL('../index.html', import.meta.url), 'utf8');
  assert.match(html, /manifest\.webmanifest/);
  assert.match(html, /js\/v3\.js\?v=3\.1\.0/);
  assert.match(html, /js\/logic\.js/);
});

test('home shelves use watch, follow and similarity', () => {
  const demo = L.createDemoState(NOW);
  const shelves = L.buildShelves({ videos: demo.videos.filter((v) => v.visibility === 'public'), mine: demo.mine, now: NOW });
  assert.deepEqual(shelves.map((s) => s.id), ['continue', 'subs', 'because']);
  assert.deepEqual(shelves[0].items.map((v) => v.id), ['v_bunny']);
  assert.ok(shelves[1].items.some((v) => v.id === 'v_nova1'));
  assert.ok(shelves[1].items.some((v) => v.id === 'v_hex'));
  assert.equal(shelves[1].items.some((v) => v.id === 'v_nova2'), false);
  assert.match(shelves[2].title, /Night Signal/);
  assert.equal(shelves[2].items.some((v) => v.id === 'v_bunny'), false);
  assert.equal(L.buildShelves({ videos: demo.videos, mine: null, now: NOW }).length, 0);
});

test('analytics series, sources and sparks earnings', () => {
  const demo = L.createDemoState(NOW);
  const mine = demo.videos.filter((v) => v.owner === 'u_ada');
  const model = L.analyticsModel({
    days: demo.days, watchByVideo: demo.watch, videos: mine, sources: demo.sources, tips: demo.tips, unlocks: demo.unlocks, now: NOW,
  });
  assert.equal(model.series.length, 28);
  assert.ok(model.views28 > 0);
  assert.ok(model.watchSeconds > 0);
  assert.equal(model.sources.music, 9);
  assert.equal(model.earningsSparks, 25 + 10 + 40);
  assert.equal(model.top[0].id, 'v_tears');
  const off = L.analyticsModel({ days: demo.days, watchByVideo: demo.watch, videos: mine, sources: demo.sources, tips: [], unlocks: [], now: NOW });
  assert.equal(off.earningsSparks, 0);
  const chart = L.chartPoints(model.series, 'views');
  assert.equal(chart.vals.length, 28);
  assert.ok(chart.max >= 1);
});

test('sparks tips, unlocks and the feature flag', () => {
  assert.deepEqual(L.monetizationState({ config: {}, preview: false }), { on: false, paymentsLive: false, preview: false, server: false });
  const preview = L.monetizationState({ config: { monetization: false, paymentsLive: false }, preview: true });
  assert.equal(preview.on, true);
  assert.equal(preview.paymentsLive, false);
  assert.equal(preview.preview, true);
  const live = L.monetizationState({ config: { paymentsLive: true }, preview: false });
  assert.equal(live.paymentsLive, true);
  assert.equal(live.preview, false);
  const tip = L.applyTip({ balance: 240, amount: 50 });
  assert.equal(tip.ok, true);
  assert.equal(tip.balance, 190);
  assert.equal(L.applyTip({ balance: 10, amount: 50 }).ok, false);
  assert.equal(L.applyTip({ balance: 10, amount: 0 }).ok, false);
  const locked = L.lockState({ access: 'paid', price: 40 }, { flagOn: true, owned: false, now: NOW });
  assert.equal(locked, 'paid');
  assert.equal(L.lockState({ access: 'paid', price: 40 }, { flagOn: false, owned: false, now: NOW }), null);
  const open = L.applyUnlock({ balance: 190, price: 40, owned: false });
  assert.equal(open.balance, 150);
  assert.equal(L.lockState({ access: 'paid', price: 40 }, { flagOn: true, owned: true, now: NOW }), null);
  assert.equal(L.lockState({ access: 'premiere', premiereAt: NOW + 1000 }, { flagOn: true, owned: false, now: NOW }), 'upcoming');
  assert.equal(L.lockState({ access: 'premiere', premiereAt: NOW - 1000 }, { flagOn: true, owned: false, now: NOW }), null);
});

test('collab requests and co-host acceptance', () => {
  const demo = L.createDemoState(NOW);
  const made = L.createRequest({ requests: demo.requests, from: 'ch_ada', to: 'ch_desk', kind: 'playlist', note: 'Cut together', id: 'req_new', now: NOW, playlistId: 'pl_signal' });
  assert.equal(made.ok, true);
  assert.equal(L.createRequest({ requests: made.requests, from: 'ch_ada', to: 'ch_desk', kind: 'playlist', id: 'x', now: NOW }).ok, false);
  const accepted = L.respondRequest({ requests: demo.requests, id: 'req_hex', accept: true, actor: 'ch_ada' });
  assert.equal(accepted.request.status, 'accepted');
  const applied = L.applyAccepted(accepted.request, demo.shows, demo.members);
  assert.ok(applied.shows[0].cohosts.includes('ch_hex'));
  assert.equal(L.respondRequest({ requests: demo.requests, id: 'req_hex', accept: true, actor: 'ch_hex' }).ok, false);
  assert.equal(L.canEditPlaylist({ isOwner: false, playlistId: 'pl_signal', members: demo.members, meCh: 'ch_nova' }), true);
  assert.equal(L.canEditPlaylist({ isOwner: false, playlistId: 'pl_signal', members: demo.members, meCh: 'ch_hex' }), false);
});

test('music links stay usable when the site is down', () => {
  assert.equal(L.musicOrigin('', 'localhost'), 'http://localhost:3000');
  assert.equal(L.musicOrigin('https://music.example/', 'tv.wunderland.gg'), 'https://music.example');
  const href = L.musicListenUrl('https://music.wunderland.gg', { q: 'Night Signal' });
  assert.equal(href, 'https://music.wunderland.gg/search?q=Night%20Signal&type=tracks');
  assert.match(L.musicListenUrl('https://music.wunderland.gg', { isrc: 'US-ABC' }), /\/catalog\/track\/US-ABC$/);
  assert.equal(L.musicNote({ ok: true }), '');
  assert.match(L.musicNote({ ok: false }), /unreachable/);
  assert.equal(L.classifyLanding({ hash: '#/', referrer: 'https://music.wunderland.gg/search?q=a', musicHost: 'https://music.wunderland.gg' }), 'music');
  assert.equal(L.classifyLanding({ hash: '#/results?q=a', referrer: '', musicHost: 'https://music.wunderland.gg' }), 'search');
  const bumped = L.bumpSource({ home: 1 }, 'music');
  assert.equal(bumped.music, 1);
  assert.equal(bumped.home, 1);
});

test('watch time buckets are additive', () => {
  const next = L.addWatchSeconds({}, 'v_bunny', '2026-12-11', 4.2);
  const more = L.addWatchSeconds(next, 'v_bunny', '2026-12-11', 5);
  assert.equal(more.v_bunny['2026-12-11'], 9);
  assert.equal(L.addWatchSeconds(more, 'v_bunny', '2026-12-11', 0).v_bunny['2026-12-11'], 9);
});
