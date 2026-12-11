import test from 'node:test';
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
import { readFileSync } from 'node:fs';

const require = createRequire(import.meta.url);
const L = require('../js/logic.js');

test('3.1.0 is the displayed version', () => {
  assert.equal(L.VERSION, '3.1.0');
  const pkg = JSON.parse(readFileSync(new URL('../package.json', import.meta.url), 'utf8'));
  assert.equal(pkg.version, '3.1.0');
  const html = readFileSync(new URL('../index.html', import.meta.url), 'utf8');
  assert.match(html, /js\/bridge\.js\?v=3\.1\.0/);
  assert.match(readFileSync(new URL('../CHANGELOG.md', import.meta.url), 'utf8'), /## 3\.1\.0/);
});

test('bridge probe replaces preview only when MUSIC answers', () => {
  const off = L.interpretBridge(null);
  assert.equal(off.connected, false);
  const signedOut = L.interpretBridge({ ok: false, error: 'Sign in with your WUNDERLAND Account.', wallet: { balance: 0, paymentsLive: false }, push: null });
  assert.equal(signedOut.connected, false);
  assert.equal(signedOut.paymentsLive, false);
  assert.equal(L.interpretBridge({ ok: false }).connected, false);
  const live = L.interpretBridge({ ok: true, version: '3.1.0', wallet: { balance: 80, paymentsLive: true }, push: { publicKey: 'abc' } });
  assert.equal(live.connected, true);
  assert.equal(live.paymentsLive, true);
  assert.equal(live.balance, 80);
  assert.equal(live.push.publicKey, 'abc');
  const quiet = L.interpretBridge({ ok: true, wallet: { balance: 10, paymentsLive: false } });
  assert.equal(quiet.connected, true);
  assert.equal(quiet.paymentsLive, false);
  assert.equal(quiet.push, null);
});

test('Mux playback falls back when the browser cannot play HLS', () => {
  const show = { playbackUrl: 'https://stream.mux.com/abc.m3u8', fallbackUrl: '/assets/demo/reel.mp4' };
  assert.equal(L.pickPlayback(show, true).mode, 'mux');
  assert.equal(L.pickPlayback(show, true).src, show.playbackUrl);
  const no = L.pickPlayback(show, false);
  assert.equal(no.mode, 'mux-unsupported');
  assert.equal(no.src, '/assets/demo/reel.mp4');
  assert.equal(L.pickPlayback({ playbackUrl: null, fallbackUrl: '/a.mp4' }, true).mode, 'stage');
  assert.equal(L.pickPlayback({ fallbackUrl: '/a.mp4' }, false).mode, 'stage');
  const mismatch = L.unlockMismatch({ error: 'This video costs 40 Sparks.' }, '');
  assert.equal(mismatch.price, 40);
  assert.match(mismatch.message, /40/);
  assert.equal(L.unlockMismatch({ error: 'Not enough Sparks.' }, ''), null);
  assert.equal(L.pickPlayback({ playbackUrl: 'https://cdn.example/live.mp4', fallbackUrl: '/a.mp4' }, false).mode, 'mux');
});

test('download CORS note is only for another origin', () => {
  assert.equal(L.downloadCors('https://tv.wunderland.gg', 'https://tv.wunderland.gg/assets/demo/reel.mp4').sameOrigin, true);
  const cross = L.downloadCors('https://tv.wunderland.gg', 'https://music.wunderland.gg/api/tv/media/v/x');
  assert.equal(cross.sameOrigin, false);
  assert.match(cross.note, /Access-Control-Allow-Origin: https:\/\/tv\.wunderland\.gg/);
});

test('remote collab replaces the local copy when MUSIC sends one', () => {
  const local = { requests: [{ id: 'old' }], members: {}, shows: [] };
  assert.equal(L.mergeCollab(local, null).source, 'local');
  const remote = L.mergeCollab(local, { requests: [{ id: 'new' }], members: { pl: [] }, shows: [{ id: 's', playbackUrl: 'https://stream.mux.com/a.m3u8' }] });
  assert.equal(remote.source, 'music');
  assert.equal(remote.requests[0].id, 'new');
  assert.equal(remote.shows[0].playbackUrl.includes('mux'), true);
});
