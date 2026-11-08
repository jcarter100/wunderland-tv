#!/usr/bin/env node
// Promote (or demote) an EXISTING account to admin. Never creates accounts or passwords (same approach as Wunderland Music).
//
//   node scripts/make-admin.mjs --email you@example.com     # promote by sign-in email
//   node scripts/make-admin.mjs --handle yourhandle          # or by channel handle (with or without @)
//   node scripts/make-admin.mjs --id 12                      # or by account id
//   node scripts/make-admin.mjs --email you@example.com --demote
//   node scripts/make-admin.mjs --list                       # show current admins
//
// Uses DATA_DIR (default ./data) like the server. On Railway: `railway ssh` then `cd /app && node scripts/make-admin.mjs --email …`.
import Database from 'better-sqlite3';
import path from 'path';
import fs from 'fs';

const args = process.argv.slice(2);
const flag = (n) => args.includes(n);
const val = (n) => { const i = args.indexOf(n); return i >= 0 ? args[i + 1] : undefined; };
const DATA_DIR = path.resolve(process.env.DATA_DIR || path.join(process.cwd(), 'data'));
const file = path.join(DATA_DIR, 'wunderland-tv.db');
if (!fs.existsSync(file)) { console.error(`No database at ${file}. Set DATA_DIR (on Railway it is /data).`); process.exit(1); }
const db = new Database(file);
db.pragma('busy_timeout = 5000');

if (flag('--list')) {
  console.table(db.prepare("SELECT id, ch_id, email, handle, name, role FROM users WHERE role = 'admin' ORDER BY id").all());
  process.exit(0);
}
const email = val('--email'), handle = val('--handle'), id = val('--id');
if (!email && !handle && !id) { console.error('Usage: node scripts/make-admin.mjs --email <email> | --handle <handle> | --id <n> [--demote] | --list'); process.exit(1); }
const u = id ? db.prepare('SELECT id, email, handle, name, role FROM users WHERE id = ?').get(Number(id))
  : email ? db.prepare('SELECT id, email, handle, name, role FROM users WHERE email = ? COLLATE NOCASE').get(email.trim())
  : db.prepare('SELECT id, email, handle, name, role FROM users WHERE handle = ? COLLATE NOCASE').get(handle.replace(/^@/, '').trim());
if (!u) { console.error('No such account. The person must sign up on the site first.'); process.exit(1); }
if (!u.email) { console.error('That is a house channel without a login. Give it one first with scripts/set-channel-login.mjs.'); process.exit(1); }
const role = flag('--demote') ? 'user' : 'admin';
db.prepare('UPDATE users SET role = ? WHERE id = ?').run(role, u.id);
console.log(`Account #${u.id} @${u.handle} (${u.name}, ${u.email}): ${u.role} → ${role}`);
