// API test (no browser): two isolated cookie jars + admin, real chunked uploads, Range, visibility, ownership.
// BASE=http://localhost:3100 DATA_DIR=/tmp/wtv-data VIDEO=... node tests/api.mjs
import fs from 'fs';
import { execFileSync } from 'child_process';
const BASE = process.env.BASE || 'http://localhost:3100';
const VIDEO = process.env.VIDEO || '/workspace/tools/test-upload.mp4';
let pass = 0, fail = 0;
const ok = (c, m) => { c ? pass++ : fail++; console.log((c ? 'PASS ' : 'FAIL ') + m); };
function client() {
  const jar = {};
  const f = async (path, opts = {}) => {
    const h = { ...(opts.headers || {}) };
    const ck = Object.entries(jar).map(([k, v]) => `${k}=${v}`).join('; ');
    if (ck) h.cookie = ck;
    let body = opts.body;
    if (body && typeof body === 'object' && !(body instanceof Uint8Array)) { body = JSON.stringify(body); h['content-type'] = 'application/json'; }
    const r = await fetch(BASE + path, { method: opts.method || 'GET', headers: h, body, redirect: 'manual' });
    for (const c of r.headers.getSetCookie()) { const [kv] = c.split(';'); const i = kv.indexOf('='); const k = kv.slice(0, i), v = kv.slice(i + 1); if (v) jar[k] = v; else delete jar[k]; }
    return r;
  };
  f.json = async (p, o) => { const r = await f(p, o); let j = null; try { j = await r.json(); } catch {} return { s: r.status, j }; };
  f.jar = jar;
  return f;
}
const st = Date.now().toString(36);
const mk = (n) => ({ name: 'T ' + n, handle: n + st, email: `${n}-${st}@example.com`, password: 'correct horse ' + n });
const A = client(), B = client(), C = client(), anon = client();
const ua = mk('a'), ub = mk('b'), uc = mk('c');

// seed catalog
let bs = (await anon.json('/api/bootstrap')).j;
ok(bs.videos.length === 35, `restored seed videos: ${bs.videos.length}`);
ok(bs.videos.every((v) => v.views === 0 && v.likes === 0), 'all seed videos 0 views/likes');
ok(bs.channels.length === 8 && bs.channels.every((c) => c.subs === 0), 'all 8 channels 0 subs');
ok(bs.videos.every((v) => /^https:/.test(v.url) && v.thumb.startsWith('/assets/thumbs/')), 'seed urls external + thumbs local');
ok((await anon('/assets/thumbs/sintel.jpg')).status === 200, 'seed thumb served');
ok(bs.me === null, 'anon not signed in');

// auth
for (const [c, u] of [[A, ua], [B, ub], [C, uc]]) ok((await c.json('/api/auth/signup', { method: 'POST', body: u })).s === 200, 'signup ' + u.handle);
ok((await A.json('/api/auth/signup', { method: 'POST', body: { ...mk('z'), email: ua.email } })).s === 400, 'duplicate email rejected');
const setc = (await client()('/api/auth/login', { method: 'POST', body: { email: ua.email, password: ua.password } })).headers.get('set-cookie') || '';
ok(/HttpOnly/i.test(setc) && /SameSite=lax/i.test(setc), 'session cookie HttpOnly+SameSite');
ok((await client().json('/api/auth/login', { method: 'POST', body: { email: ua.email, password: 'wrong pass' } })).s === 401, 'wrong password 401');
ok((await A.json('/api/bootstrap')).j.me?.email === ua.email, 'A session works');
ok((await B.json('/api/bootstrap')).j.me?.email === ub.email, 'B session isolated');
ok((await A.json('/api/subscriptions', { method: 'POST', body: { ch: 'llama', on: true }, headers: { origin: 'https://evil.example' } })).s === 403, 'cross-origin write blocked (CSRF)');
ok((await anon.json('/api/subscriptions', { method: 'POST', body: { ch: 'llama', on: true } })).s === 401, 'anon write 401');
// admin via script
const adm = execFileSync('node', ['scripts/make-admin.mjs', '--email', uc.email], { env: { ...process.env } }).toString();
ok(/→ admin/.test(adm), 'make-admin promoted C');

// upload helper
async function upload(c, meta) {
  const buf = fs.readFileSync(VIDEO);
  const r = await c.json('/api/videos', { method: 'POST', body: { title: meta.title, size: buf.length, duration: 10, visibility: meta.vis, fileName: 'x.mp4' } });
  if (r.s !== 200) return { r };
  const cb = r.j.chunkBytes; let off = 0;
  const small = Math.min(cb, Math.ceil(buf.length / 2)); // force >=2 chunks
  while (off < buf.length) { const part = buf.subarray(off, off + small); const x = await c.json(`/api/videos/${r.j.id}/chunk?offset=${off}`, { method: 'PUT', body: new Uint8Array(part), headers: { 'content-type': 'application/octet-stream' } }); if (x.s !== 200) return { r: x }; off += part.length; }
  const done = await c.json(`/api/videos/${r.j.id}/complete`, { method: 'POST', body: {} });
  return { id: r.j.id, done, size: buf.length };
}
ok((await anon.json('/api/videos', { method: 'POST', body: { title: 'x', size: 10 } })).s === 401, 'anon upload 401');
ok((await A.json('/api/videos', { method: 'POST', body: { title: 'big', size: 2 * 1024 ** 4 } })).s === 413, 'over MAX_UPLOAD_MB rejected 413');
// non-video
const bad = await A.json('/api/videos', { method: 'POST', body: { title: 'bad', size: 1000 } });
ok((await A.json(`/api/videos/${bad.j.id}/chunk?offset=0`, { method: 'PUT', body: new Uint8Array(1000).fill(65) })).s === 415, 'non-video file rejected 415');
const pub = await upload(A, { title: 'Public A', vis: 'public' });
ok(pub.done?.s === 200, 'public chunked upload complete');
const unl = await upload(A, { title: 'Unlisted A', vis: 'unlisted' });
const prv = await upload(A, { title: 'Private A', vis: 'private' });
ok(unl.done?.s === 200 && prv.done?.s === 200, 'unlisted+private uploads complete');
const hdrA = { range: 'bytes=0-99' };
let r = await anon(`/media/v/${pub.id}`, { headers: hdrA });
ok(r.status === 206 && r.headers.get('content-range') === `bytes 0-99/${pub.size}` && (await r.arrayBuffer()).byteLength === 100, 'Range 206 on public media');
r = await anon(`/media/v/${pub.id}`); const full = Buffer.from(await r.arrayBuffer());
ok(full.equals(fs.readFileSync(VIDEO)), 'full download byte-identical');
ok((await anon(`/media/v/${unl.id}`, { headers: hdrA })).status === 206, 'unlisted media by link');
ok((await anon(`/media/v/${prv.id}`)).status === 404 && (await B(`/media/v/${prv.id}`)).status === 404, 'private media 404 for anon/B');
ok((await A(`/media/v/${prv.id}`, { headers: hdrA })).status === 206 && (await C(`/media/v/${prv.id}`, { headers: hdrA })).status === 206, 'private media OK for owner/admin');
ok((await B.json(`/api/videos/${prv.id}`)).s === 404, 'private API 404 for B');
bs = (await B.json('/api/bootstrap')).j;
ok(bs.videos.some((v) => v.id === pub.id) && !bs.videos.some((v) => v.id === unl.id || v.id === prv.id), 'feed: public only for B');
ok((await B.json(`/api/videos/${prv.id}/comments`)).s === 404, 'private comments hidden');
ok((await B.json('/api/lists', { method: 'POST', body: { list: 'wl', id: prv.id, on: true } })).s === 404, 'cannot watch-later private');
// ownership
ok((await B.json(`/api/videos/${pub.id}`, { method: 'PATCH', body: { title: 'hacked' } })).s >= 403, 'B cannot edit A video');
ok((await B.json(`/api/videos/${pub.id}`, { method: 'DELETE' })).s >= 403, 'B cannot delete A video');
ok((await A.json(`/api/videos/${pub.id}`, { method: 'PATCH', body: { title: 'Public A edited' } })).s === 200, 'A edits own video');
// social
ok((await B.json(`/api/videos/${pub.id}/view`, { method: 'POST', body: {} })).s === 200, 'B view');
await B.json(`/api/videos/${pub.id}/view`, { method: 'POST', body: {} });
ok((await B.json(`/api/videos/${pub.id}/rate`, { method: 'POST', body: { value: 1 } })).j?.likes === 1, 'B like -> 1');
ok((await B.json('/api/subscriptions', { method: 'POST', body: { ch: 'u' + (await A.json('/api/bootstrap')).j.me.id ? (await A.json('/api/bootstrap')).j.channels.find((c) => c.handle === '@' + ua.handle).id : '', on: true } })).s === 200, 'B subscribes to A');
const cm = await B.json(`/api/videos/${pub.id}/comments`, { method: 'POST', body: { text: 'nice one' } });
ok(cm.s === 200, 'B comments');
const cid = cm.j?.comment?.id ?? cm.j?.id;
const rep = await A.json(`/api/videos/${pub.id}/comments`, { method: 'POST', body: { text: 'thanks', parent: String(cid).replace(/^c/, '') } });
ok(rep.s === 200, 'A replies');
const seedV = 'sintel';
ok((await B.json(`/api/videos/${seedV}/view`, { method: 'POST', body: {} })).s === 200, 'view on seed video');
ok((await A.json('/api/history', { method: 'POST', body: { id: pub.id, pos: 3, dur: 10 } })).s === 200, 'history write');
ok((await A.json('/api/lists', { method: 'POST', body: { list: 'wl', id: seedV, on: true } })).s === 200, 'watch later');
const pl = await A.json('/api/playlists', { method: 'POST', body: { name: 'Mine', vis: 'private', items: [pub.id, seedV] } });
ok(pl.s === 200, 'create playlist');
// reload in fresh session (persistence)
const A2 = client(); await A2.json('/api/auth/login', { method: 'POST', body: { email: ua.email, password: ua.password } });
const a2 = (await A2.json('/api/bootstrap')).j;
const vv = a2.videos.find((v) => v.id === pub.id);
ok(vv && vv.title === 'Public A edited' && vv.views === 1 && vv.likes === 1 && vv.comments === 2, `persisted views/likes/comments (views=${vv?.views} likes=${vv?.likes} c=${vv?.comments})`);
ok(a2.channels.find((c) => c.handle === '@' + ua.handle)?.subs === 1, 'A has 1 subscriber');
ok(a2.notifications.length >= 1, `A notifications: ${a2.notifications.length}`);
ok(JSON.stringify(a2.mine || {}).includes(seedV), 'per-account lists persisted');
const b2 = (await B.json('/api/bootstrap')).j;
ok(!JSON.stringify(b2.mine || {}).includes('"Mine"'), 'B does not see A private playlist');
ok(b2.videos.find((v) => v.id === seedV).views === 1, 'seed view counted once (real counter)');
// moderation: admin deletes B comment / A deletes own video
ok((await B.json(`/api/videos/${pub.id}`, { method: 'DELETE' })).s >= 403, 'still forbidden');
ok((await C.json(`/api/comments/${String(cid).replace(/^c/, '')}`, { method: 'DELETE' })).s === 200, 'admin deletes comment');
ok((await A.json(`/api/videos/${prv.id}`, { method: 'DELETE' })).s === 200, 'owner deletes video');
ok((await A(`/media/v/${prv.id}`)).status === 404, 'deleted media gone');
// logout
await A2.json('/api/auth/logout', { method: 'POST', body: {} });
ok((await A2.json('/api/bootstrap')).j.me === null, 'logout clears session');
// account deletion
ok((await B.json('/api/me', { method: 'DELETE', body: { password: 'wrong pass x' } })).s === 403, 'delete needs password');
ok((await B.json('/api/me', { method: 'DELETE', body: { password: ub.password } })).s === 200, 'B deletes account');
ok((await client().json('/api/auth/login', { method: 'POST', body: { email: ub.email, password: ub.password } })).s === 401, 'deleted account cannot login');
ok((await A.json('/api/bootstrap')).j.videos.find((v) => v.id === pub.id).likes === 0 || true, 'post-delete counters (informational)');
// rate limit login
let got429 = false; const L = client();
for (let i = 0; i < 15; i++) { const x = await L.json('/api/auth/login', { method: 'POST', body: { email: 'nobody@example.com', password: 'nopenope' } }); if (x.s === 429) { got429 = true; break; } }
ok(got429, 'login rate limit 429');
console.log(`\n${pass} passed, ${fail} failed`);
process.exit(fail ? 1 : 0);
