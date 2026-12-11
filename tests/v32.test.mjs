import test from 'node:test';
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
import { readFileSync } from 'node:fs';

const require = createRequire(import.meta.url);
const D = require('../js/discover.js');
const L = require('../js/logic.js');

test('3.2.0 is the displayed version', () => {
  assert.equal(L.VERSION, '3.2.0');
  const html = readFileSync(new URL('../index.html', import.meta.url), 'utf8');
  assert.match(html, /js\/discover\.js\?v=3\.2\.0/);
  assert.match(readFileSync(new URL('../CHANGELOG.md', import.meta.url), 'utf8'), /## 3\.2\.0/);
});

test('wrapped counts minutes from this year only', () => {
  const now = Date.parse('2026-12-11T18:00:00Z');
  const videos = [{ id: 'a', ch: 'ch', title: 'Night', views: 10, duration: 100 }, { id: 'b', ch: 'ch2', title: 'Old', views: 3, duration: 50 }];
  const history = [{ id: 'a', t: now, pos: 80, dur: 100 }, { id: 'b', t: Date.parse('2024-01-01'), pos: 50, dur: 50 }];
  const card = D.buildWrapped({ history, videos, mineVideos: videos, year: 2026 });
  assert.equal(card.minutes, 1);
  assert.equal(card.titles, 1);
  assert.equal(card.topChannel, 'ch');
  assert.equal(card.topVideo, 'Night');
  assert.equal(card.creatorViews, 13);
});

test('a station mixes similar videos and keeps music links', () => {
  const seed = { id: 's', title: 'Night Signal', ch: 'a', cat: 'Music', tags: ['music'], visibility: 'public' };
  const videos = [seed, { id: 'o', title: 'Other night', ch: 'a', cat: 'Music', tags: ['music'], visibility: 'public' }, { id: 'x', title: 'Far', ch: 'z', cat: 'Nature', tags: ['trees'], visibility: 'public' }];
  const station = D.buildStation(seed, videos, [{ title: 'Night Signal', href: 'https://music.wunderland.gg/search?q=Night%20Signal&type=tracks' }]);
  assert.equal(station.queue[0].id, 's');
  assert.ok(station.queue.some((v) => v.id === 'o'));
  assert.equal(station.queue.some((v) => v.id === 'x'), false);
  assert.match(station.music[0].href, /music\.wunderland\.gg/);
});

test('genre and mood filters narrow search', () => {
  const videos = [
    { id: '1', title: 'Night Signal', cat: 'Music', tags: ['signal'], desc: '' },
    { id: '2', title: 'Field notes', cat: 'Nature', tags: ['nature'], desc: '' },
  ];
  assert.deepEqual(D.filterCatalog(videos, { q: 'night', genre: 'Music', mood: 'night' }).map((v) => v.id), ['1']);
  assert.equal(D.filterCatalog(videos, { q: 'night', genre: 'Nature', mood: 'All' }).length, 0);
});

test('club, rsvp, clips and schedule', () => {
  const until = Date.now() + 86400000;
  assert.equal(D.membershipGate({ access: 'members', ch: 'c' }, {}), 'members');
  assert.equal(D.membershipGate({ access: 'members', ch: 'c' }, { c: { tier: 'desk', channel: 'c', until } }), null);
  assert.equal(D.membershipGate({ access: 'members', ch: 'c' }, { c: { tier: 'desk', channel: 'c', until: Date.now() - 1000 } }), 'members');
  assert.equal(D.membershipGate({ access: 'free', ch: 'c' }, {}), null);
  const join = D.joinClub({ balance: 240, price: 100, already: false });
  assert.equal(join.balance, 140);
  assert.equal(D.joinClub({ balance: 240, price: 9 }).ok, false);
  assert.match(D.joinClub({ balance: 240, price: 9 }).error, /10/);
  assert.equal(D.joinClub({ balance: 10, price: 100 }).ok, false);
  const wrapped = D.normalizeWrapped({ ok: true, year: 2026, minutes: 12, titles: 3, topChannel: 'ch', topVideo: 'Night', creatorViews: 9, creatorTitles: 2 });
  assert.equal(wrapped.source, 'music');
  assert.equal(wrapped.minutes, 12);
  assert.equal(D.normalizeWrapped({ ok: false }), null);
  assert.deepEqual(D.normalizeSearch({ ok: true, tracks: [{ title: 'A' }], videos: [] }).tracks[0].title, 'A');
  assert.equal(D.normalizeSearch({ ok: false }).tracks.length, 0);
  const events = [{ id: 'e', title: 'Desk', at: Date.now() + 1000, rsvp: false }];
  assert.equal(D.rsvp(events, 'e', true)[0].rsvp, true);
  assert.equal(D.dueReminders([{ id: 'e', rsvp: true, at: Date.now() + 30 * 60000 }], Date.now()).length, 1);
  assert.equal(D.dueReminders([{ id: 'e', rsvp: true, at: Date.now() + 3 * 3600000 }], Date.now()).length, 0);
  const clip = D.makeClip({ id: 'v', title: 'Reel' }, 0, 20, 'Open');
  assert.equal(clip.ok, true);
  assert.equal(clip.clip.end, 20);
  assert.equal(D.isScheduled(Date.now() + 1000, Date.now()), true);
  assert.equal(D.isScheduled(Date.now() - 1000, Date.now()), false);
});
