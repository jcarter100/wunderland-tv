// End-to-end test for WUNDERLAND TV with two real accounts (A = uploader, B = viewer) plus an admin (C).
// Usage: start the server (next start) with DATA_DIR pointing at a throwaway folder, then
//   BASE=http://localhost:3100 DATA_DIR=/tmp/wtv-data node tests/e2e.mjs
// Env: CHROME_PATH (default /usr/bin/google-chrome), SHOTS (screenshot folder), VIDEO / VIDEO_VERTICAL (test files).
import { chromium } from 'playwright-core';
import { execFileSync } from 'child_process';
import fs from 'fs';
import path from 'path';

const BASE = (process.env.BASE || 'http://localhost:3100').replace(/\/$/, '');
const DATA_DIR = process.env.DATA_DIR || '/tmp/wtv-data';
const SHOTS = process.env.SHOTS || '/workspace/wunderland-tv-shots';
const VIDEO = process.env.VIDEO || '/workspace/tools/test-upload.mp4';
const VERTICAL = process.env.VIDEO_VERTICAL || '/workspace/tools/test-vertical.mp4';
fs.mkdirSync(SHOTS, { recursive: true });

let pass = 0, fail = 0;
const ok = (c, m) => { if (c) pass++; else fail++; console.log((c ? 'PASS ' : 'FAIL ') + m); };
const stamp = Date.now().toString(36);
const A = { name: 'Harbour Films', handle: 'harbour' + stamp, email: `a-${stamp}@example.com`, password: 'correct horse A1' };
const B = { name: 'Beacon Viewer', handle: 'beacon' + stamp, email: `b-${stamp}@example.com`, password: 'correct horse B2' };
const C = { name: 'Ops Desk', handle: 'ops' + stamp, email: `c-${stamp}@example.com`, password: 'correct horse C3' };
const files = (sub) => { try { return fs.readdirSync(path.join(DATA_DIR, 'uploads', sub)).filter((f) => !f.startsWith('.')); } catch { return []; } };

const browser = await chromium.launch({ executablePath: process.env.CHROME_PATH || '/usr/bin/google-chrome', args: ['--no-sandbox', '--autoplay-policy=no-user-gesture-required'] });
const consoleErrors = [];
async function newUser(label) {
  const ctx = await browser.newContext({ viewport: { width: 1280, height: 800 } });
  const p = await ctx.newPage(); p.setDefaultTimeout(15000);
  p.on('pageerror', (e) => consoleErrors.push(`[${label}] pageerror ${e.message}`));
  p.on('console', (m) => { if (m.type() === 'error') consoleErrors.push(`[${label}] ${m.text()}`); });
  p.label = label;
  return p;
}
const go = async (p, hash, wait = 900) => { await p.evaluate((h) => (location.hash = h), hash); await p.waitForTimeout(wait); };
const mainText = (p) => p.evaluate(() => document.querySelector('#main').innerText);
const api = (p, method, url, data) => p.evaluate(async ([m, u, d]) => { const r = await fetch(u, { method: m, headers: d ? { 'Content-Type': 'application/json' } : {}, body: d ? JSON.stringify(d) : undefined }); let j = null; try { j = await r.json(); } catch {} return { status: r.status, body: j }; }, [method, url, data]);
async function signUp(p, u) {
  await p.click('#topbar [data-signin]'); await p.waitForSelector('.auth-form');
  await p.click('.modal [data-switch]'); await p.waitForSelector('.auth-form [name=handle]');
  await p.fill('.auth-form [name=name]', u.name); await p.fill('.auth-form [name=handle]', '@' + u.handle);
  await p.fill('.auth-form [name=email]', u.email); await p.fill('.auth-form [name=password]', u.password);
  await p.click('.auth-form [type=submit]'); await p.waitForSelector('#topbar [data-profile]');
  await p.waitForTimeout(400);
}
async function upload(p, file, title, { tags = '', vis = 'public' } = {}) {
  await p.evaluate(() => WT.upload()); await p.waitForSelector('.modal .drop input[type=file]', { state: 'attached' });
  await p.setInputFiles('.modal .drop input[type=file]', file);
  await p.waitForSelector('[data-f=title]', { timeout: 30000 });
  await p.fill('[data-f=title]', title); await p.fill('[data-f=desc]', `Test upload: ${title}\n0:00 Start\n0:03 Middle`); await p.fill('[data-f=tags]', tags);
  const short = await p.isChecked('[data-f=short]');
  await p.click('[data-next]'); await p.click(`input[name=vis][value=${vis}]`); await p.click('[data-pub]');
  await p.waitForFunction(() => !document.querySelector('.modal .up'), null, { timeout: 60000 });
  await p.waitForTimeout(600);
  const v = await p.evaluate((t) => WT.store.myVideos().find((x) => x.title === t), title);
  return { v, short };
}

try {
  /* ---------- signed-out visitor ---------- */
  const anon = await newUser('anon');
  await anon.goto(BASE + '/#/', { waitUntil: 'load' }); await anon.waitForSelector('#topbar [data-signin]');
  await anon.waitForTimeout(800);
  let t = await mainText(anon);
  ok(t.includes('No videos') && t.includes('yet'), 'empty site: home shows the “No videos yet” state');
  const chans = await anon.evaluate(() => WT.store.allChannels().map((c) => c.name));
  ok(chans.length === 8 && chans.includes('Department of Llamas') && chans.includes('Graphite Motion Lab'), 'the 8 seeded channels are listed (' + chans.length + ')');
  ok(!(await anon.evaluate(() => !!document.querySelector('[data-act=switch]'))), 'no fake switch-account profiles');
  const csrf = await fetch(BASE + '/api/auth/signup', { method: 'POST', headers: { 'Content-Type': 'application/json', Origin: 'https://evil.example' }, body: JSON.stringify({ email: 'x@y.z', password: '12345678', name: 'x', handle: 'xxx' }) });
  ok(csrf.status === 403, 'cross-origin POST blocked (CSRF) → ' + csrf.status);
  const seedLogin = await api(anon, 'POST', '/api/auth/login', { email: 'wunderlandpictures', password: 'anything' });
  ok(seedLogin.status === 401 || seedLogin.status === 400, 'seeded channels have no usable login');

  /* ---------- A signs up and uploads ---------- */
  const a = await newUser('A');
  await a.goto(BASE + '/#/', { waitUntil: 'load' }); await a.waitForSelector('#topbar [data-signin]');
  await a.click('#topbar [data-signin]'); await a.waitForSelector('.auth-form');
  await a.waitForTimeout(300);
  await a.screenshot({ path: path.join(SHOTS, '20-signin.png') });
  await a.click('.modal [data-close]');
  await signUp(a, A);
  const meA = await a.evaluate(() => WT.store.me());
  ok(meA && meA.handle === '@' + A.handle && meA.ch, 'A signed up and has a channel (' + (meA && meA.ch) + ')');
  const cookies = await a.context().cookies();
  const sess = cookies.find((c) => c.name === 'wt_session');
  ok(sess && sess.httpOnly && sess.sameSite === 'Lax', 'session cookie is httpOnly + SameSite=Lax');
  const up1 = await upload(a, VIDEO, 'Harbour Light Study', { tags: 'harbour, light' });
  ok(up1.v && !up1.short, 'A uploaded a landscape video (not auto-marked Short)');
  const vid = up1.v.id;
  ok(files('videos').length === 1 && files('thumbs').length === 1, 'video + captured thumbnail stored under DATA_DIR/uploads');
  ok(await a.evaluate(() => location.hash.startsWith('#/studio')), 'after upload A lands in Studio');
  ok((await mainText(a)).includes('Harbour Light Study'), 'Studio lists the upload');

  /* ---------- B signs up and finds the video ---------- */
  const b = await newUser('B');
  await b.goto(BASE + '/#/', { waitUntil: 'load' }); await b.waitForSelector('#topbar [data-signin]');
  t = await mainText(b); ok(t.includes('Harbour Light Study'), 'signed-out visitor sees A’s video on home (shared across browsers)');
  await signUp(b, B);
  await go(b, '#/', 1200); await b.mouse.move(5, 790);
  t = await mainText(b); ok(t.includes('Harbour Light Study') && t.includes(A.name), 'B sees A’s video on home');
  await b.screenshot({ path: path.join(SHOTS, '21-home-with-upload.png') });
  await go(b, '#/results?q=harbour', 900); t = await mainText(b); ok(t.includes('Harbour Light Study'), 'B finds it in search');
  await go(b, '#/results?q=harbour&type=short&f=1', 700); t = await mainText(b); ok(!t.includes('Harbour Light Study'), 'search filter (Shorts) excludes the landscape video');
  await go(b, '#/channel/' + meA.ch + '/videos', 1400); t = await mainText(b); ok(t.includes('Harbour Light Study') && t.includes(A.name), 'B sees it on A’s channel');

  /* ---------- B watches: Range seek, view, like, comment, subscribe ---------- */
  await go(b, '#/watch/' + vid, 500);
  await b.waitForFunction(() => { const v = document.querySelector('.player-slot video, video'); return v && v.readyState >= 2 && !v.paused; }, null, { timeout: 20000 }).catch(() => {});
  const seek = await b.evaluate(async () => { const v = WT.player.video; v.currentTime = 5; await new Promise((r) => { v.addEventListener('seeked', r, { once: true }); setTimeout(r, 5000); }); return { t: v.currentTime, d: v.duration, err: v.error && v.error.code }; });
  ok(Math.abs(seek.t - 5) < 0.6 && !seek.err, `seeking works (currentTime ${seek.t.toFixed(2)} / ${seek.d.toFixed(2)})`);
  const range = await b.evaluate(async (id) => { const r = await fetch('/media/v/' + id, { headers: { Range: 'bytes=1000-1999' } }); const buf = await r.arrayBuffer(); return { s: r.status, cr: r.headers.get('content-range'), ar: r.headers.get('accept-ranges'), n: buf.byteLength }; }, vid);
  ok(range.s === 206 && range.n === 1000 && /^bytes 1000-1999\//.test(range.cr || ''), `HTTP Range → ${range.s} ${range.cr} (${range.n} bytes)`);
  await b.waitForTimeout(1200);
  let info = await api(b, 'GET', '/api/videos/' + vid);
  ok(info.body.video.views === 1, 'view counted once (' + info.body.video.views + ')');
  await b.evaluate(() => WT.player.seekTo(0)); await b.waitForTimeout(300);
  await api(b, 'POST', `/api/videos/${vid}/view`); info = await api(b, 'GET', '/api/videos/' + vid);
  ok(info.body.video.views === 1, 'repeat view in the same session is deduplicated');
  await b.click('.w-actions [data-a=like]'); await b.waitForTimeout(700);
  info = await api(b, 'GET', '/api/videos/' + vid); ok(info.body.video.likes === 1, 'like stored on the server');
  await b.click('.comments .c-input'); await b.fill('.comments .c-input', 'Beautiful light at 0:03 — subscribed!');
  await b.click('.comments [data-f=submit]'); await b.waitForTimeout(900);
  t = await b.evaluate(() => document.querySelector('.comments').innerText); ok(t.includes('Beautiful light') && t.includes('1 Comments'), 'B posted a comment');
  await b.click('.w-owner [data-sub]'); await b.waitForTimeout(800);
  ok(await b.evaluate(() => document.querySelector('.w-owner [data-sub]').textContent.trim() === 'Subscribed'), 'B subscribed to A');
  await b.mouse.move(640, 200); await b.waitForTimeout(300);
  await b.screenshot({ path: path.join(SHOTS, '22-watch.png') });

  /* ---------- A sees engagement, replies, pins ---------- */
  await go(a, '#/watch/' + vid, 1800);
  t = await a.evaluate(() => document.querySelector('.comments').innerText); ok(t.includes('Beautiful light'), 'A sees B’s comment');
  const likesShown = await a.evaluate(() => document.querySelector('.w-actions [data-a=like]').textContent.trim()); ok(likesShown === '1', 'A sees 1 like');
  await a.hover('.comments .c'); await a.click('.comments .c [data-c=menu]'); await a.click('.menu [data-act=pin]'); await a.waitForTimeout(700);
  t = await a.evaluate(() => document.querySelector('.comments').innerText); ok(/Pinned by/.test(t), 'owner can pin a comment');
  await a.click('.comments .c [data-c=reply]'); await a.fill('.comments .c-replyform .c-input', 'Thank you!'); await a.click('.comments .c-replyform [data-f=submit]'); await a.waitForTimeout(900);
  const cm = await api(a, 'GET', `/api/videos/${vid}/comments`); ok(cm.body.comments.length === 2 && cm.body.comments.some((c) => c.parent), 'reply stored');
  const notB1 = await api(b, 'GET', '/api/notifications'); ok(notB1.body.notifications.some((n) => /replied/.test(n.text)), 'B notified about the reply');
  const studioSubs = await (async () => { await go(a, '#/studio', 900); return mainText(a); })();
  ok(/1\s*Subscribers/i.test(studioSubs.replace(/\n/g, ' ')), 'A’s Studio shows 1 subscriber');
  await a.mouse.move(5, 790);
  await a.screenshot({ path: path.join(SHOTS, '23-studio.png') });

  /* ---------- A uploads again → B notified ---------- */
  const up2 = await upload(a, VERTICAL, 'Tower Vertical #shorts', { tags: 'tower' });
  ok(up2.v && up2.short && up2.v.short, 'vertical ≤3 min video auto-detected as a Short');
  await b.evaluate(() => WT.store.pollNotifications()); await go(b, '#/', 900);
  const badge = await b.evaluate(() => (document.querySelector('#topbar .badge') || {}).textContent || '');
  ok(Number(badge) >= 1, 'B has an unread notification badge (' + badge + ')');
  await b.click('#topbar [data-bellpanel]'); await b.waitForTimeout(400);
  t = await b.evaluate(() => (document.querySelector('.notif-panel') || {}).innerText || '');
  ok(t.includes(A.name) && t.includes('Tower Vertical'), 'B’s notification: “' + A.name + ' uploaded: Tower Vertical…”');
  await b.keyboard.press('Escape'); await b.mouse.click(5, 790);
  await go(b, '#/subscriptions', 1200); t = await mainText(b); ok(t.includes('Tower Vertical') || t.includes('Harbour Light Study'), 'subscriptions feed shows A’s uploads');
  await go(b, '#/shorts/' + up2.v.id, 1500); ok(await b.evaluate(() => document.querySelectorAll('.short').length >= 1), 'Short plays in the Shorts feed');

  /* ---------- B: watch later, playlist, history ---------- */
  await go(b, '#/', 800);
  await b.evaluate((id) => WT.store.setWL(id, true), vid);
  const pl = await b.evaluate(async (id) => { const p = await WT.store.createPlaylist({ name: 'Harbour picks', vis: 'public', items: [id] }); return p.id; }, vid);
  await b.waitForTimeout(500);
  const bb = await api(b, 'GET', '/api/bootstrap');
  ok(bb.body.mine.watchLater.includes(vid) && bb.body.mine.playlists.some((p) => p.id === pl && p.items.includes(vid)) && bb.body.mine.history.some((h) => h.id === vid) && bb.body.mine.liked.includes(vid), 'watch later, playlist, history and liked persist server-side');

  /* ---------- private / unlisted ---------- */
  await a.evaluate((id) => WT.store.updateVideo(id, { visibility: 'private' }), vid);
  const privAnon = await fetch(BASE + '/media/v/' + vid, { headers: { Range: 'bytes=0-10' } });
  ok(privAnon.status === 404, 'private video file not served to others (' + privAnon.status + ')');
  await a.evaluate((id) => WT.store.updateVideo(id, { visibility: 'unlisted' }), vid);
  const unl = await fetch(BASE + '/api/videos/' + vid); const boot = await (await fetch(BASE + '/api/bootstrap')).json();
  ok(unl.status === 200 && !boot.videos.some((v) => v.id === vid), 'unlisted: reachable by link, hidden from feeds');
  await a.evaluate((id) => WT.store.updateVideo(id, { visibility: 'public' }), vid);

  /* ---------- signed-out browsing ---------- */
  await anon.goto(BASE + '/#/watch/' + vid, { waitUntil: 'load' }); await anon.waitForTimeout(2500);
  const anonPlay = await anon.evaluate(() => { const v = WT.player.video; return v && v.readyState >= 2; });
  ok(anonPlay, 'signed-out visitor can watch');
  t = await anon.evaluate(() => document.querySelector('.comments').innerText); ok(t.includes('Beautiful light'), 'signed-out visitor sees comments');
  await anon.click('.w-owner [data-sub]'); await anon.waitForTimeout(300);
  ok(await anon.evaluate(() => !!document.querySelector('.modal .auth-form')), 'Subscribe while signed out prompts sign-in');
  await anon.keyboard.press('Escape');
  await anon.click('.w-actions [data-a=like]'); await anon.waitForTimeout(300);
  ok(await anon.evaluate(() => !!document.querySelector('.modal .auth-form')), 'Like while signed out prompts sign-in');
  await anon.keyboard.press('Escape');

  /* ---------- admin ---------- */
  const c = await newUser('C');
  await c.goto(BASE + '/#/', { waitUntil: 'load' }); await c.waitForSelector('#topbar [data-signin]');
  await signUp(c, C);
  const denied = await api(c, 'DELETE', '/api/videos/' + up2.v.id); ok(denied.status === 403 || denied.status === 404, 'non-admin cannot delete someone else’s video (' + denied.status + ')');
  execFileSync('node', ['scripts/make-admin.mjs', '--email', C.email], { env: { ...process.env, DATA_DIR }, stdio: 'pipe' });
  await c.reload({ waitUntil: 'load' }); await c.waitForTimeout(1200);
  ok(await c.evaluate(() => WT.store.isAdmin()), 'make-admin.mjs promoted C to admin');
  const beforeFiles = files('videos').length;
  await go(c, '#/watch/' + up2.v.id + '?list=x', 1500);
  await c.click('.w-actions [data-a=more]'); await c.click('.menu [data-act=del]'); await c.click('.modal [data-ok]'); await c.waitForTimeout(1200);
  const gone = await fetch(BASE + '/api/videos/' + up2.v.id);
  ok(gone.status === 404 && files('videos').length === beforeFiles - 1, 'admin deleted A’s Short (record + file removed)');
  const bComment = (await api(c, 'GET', `/api/videos/${vid}/comments`)).body.comments.find((x) => !x.parent);
  const delC = await api(c, 'DELETE', '/api/comments/' + bComment.id);
  ok(delC.status === 200 && delC.body.comments.length === 0, 'admin deleted B’s comment (and its replies)');

  /* ---------- account deletion (B) ---------- */
  await go(b, '#/settings', 900);
  await b.click('[data-x=delacc]'); await b.fill('.modal [data-pw]', B.password); await b.click('.modal [data-ok]'); await b.waitForTimeout(1500);
  ok(await b.evaluate(() => !WT.store.me() && !!document.querySelector('#topbar [data-signin]')), 'B deleted their account and is signed out');
  const relog = await api(b, 'POST', '/api/auth/login', { email: B.email, password: B.password }); ok(relog.status === 401, 'deleted account can’t sign in');
  const chA = await api(a, 'GET', '/api/channels/' + meA.ch); ok(chA.body.channel.subs === 0, 'B’s subscription removed with the account');
  const plGone = await api(a, 'GET', '/api/playlists/' + pl); ok(plGone.status === 404, 'B’s playlists removed with the account');

  /* ---------- admin deletes a channel ---------- */
  await go(c, '#/channel/' + meA.ch, 1500);
  await c.click('[data-delch]'); await c.click('.modal [data-ok]'); await c.waitForTimeout(1500);
  ok((await fetch(BASE + '/api/channels/' + meA.ch)).status === 404 && files('videos').length === 0 && files('thumbs').length === 0, 'admin deleted A’s channel (videos + files removed)');
  const loginA = await api(anon, 'POST', '/api/auth/login', { email: A.email, password: A.password }); ok(loginA.status === 401, 'deleted channel’s account can’t sign in');

  /* ---------- handover a seeded channel ---------- */
  execFileSync('node', ['scripts/set-channel-login.mjs', '--channel', 'hexagon', '--email', `hex-${stamp}@example.com`], { env: { ...process.env, DATA_DIR, CHANNEL_PASSWORD: 'hexagon handover 9' }, stdio: 'pipe' });
  const hx = await newUser('hex');
  await hx.goto(BASE + '/#/', { waitUntil: 'load' }); await hx.waitForSelector('#topbar [data-signin]');
  const hl = await api(hx, 'POST', '/api/auth/login', { email: `hex-${stamp}@example.com`, password: 'hexagon handover 9' });
  await hx.reload({ waitUntil: 'load' }); await hx.waitForTimeout(800);
  ok(hl.status === 200 && (await hx.evaluate(() => WT.store.me() && WT.store.me().ch)) === 'hexagon', 'set-channel-login.mjs hands over a seeded channel');

  const bad = consoleErrors.filter((e) => !/status of 401|status of 403|status of 404/.test(e) || true);
  ok(bad.length === 0, 'console errors: ' + bad.length + (bad.length ? '\n  ' + bad.join('\n  ') : ''));
} catch (e) {
  fail++; console.log('FAIL exception: ' + (e.stack || e));
  if (consoleErrors.length) console.log('console errors so far:\n  ' + consoleErrors.join('\n  '));
} finally {
  await browser.close();
  console.log(`\n${pass} passed, ${fail} failed`);
  process.exit(fail ? 1 : 0);
}
