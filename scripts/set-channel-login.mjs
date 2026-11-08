#!/usr/bin/env node
// Hand a house channel (or any channel) over to a person by giving it a sign-in email and password.
//
//   node scripts/set-channel-login.mjs --list                                   # the channels and whether they have a login
//   node scripts/set-channel-login.mjs --channel hexagon --email ops@example.com  # prompts for the password (hidden)
//   CHANNEL_PASSWORD='…' node scripts/set-channel-login.mjs --channel hexagon --email ops@example.com
//
// The channel keeps its name, handle, subscribers and videos. Existing sessions for it are signed out.
// Uses DATA_DIR (default ./data) like the server. On Railway: `railway ssh` then `cd /app && node scripts/set-channel-login.mjs …`.
import Database from 'better-sqlite3';
import bcrypt from 'bcryptjs';
import path from 'path';
import fs from 'fs';
import readline from 'readline';

const args = process.argv.slice(2);
const val = (n) => { const i = args.indexOf(n); return i >= 0 ? args[i + 1] : undefined; };
const DATA_DIR = path.resolve(process.env.DATA_DIR || path.join(process.cwd(), 'data'));
const file = path.join(DATA_DIR, 'wunderland-tv.db');
if (!fs.existsSync(file)) { console.error(`No database at ${file}. Set DATA_DIR (on Railway it is /data).`); process.exit(1); }
const db = new Database(file);
db.pragma('busy_timeout = 5000');
db.pragma('foreign_keys = ON');

if (args.includes('--list')) {
  console.table(db.prepare("SELECT ch_id AS channel, name, '@' || handle AS handle, CASE WHEN email IS NULL THEN '(no login)' ELSE email END AS login, role, is_seed AS house FROM users ORDER BY is_seed DESC, id").all());
  process.exit(0);
}
const ch = val('--channel'), email = (val('--email') || '').trim().toLowerCase();
if (!ch || !email) { console.error('Usage: node scripts/set-channel-login.mjs --channel <channel id or @handle> --email <email>   (or --list)'); process.exit(1); }
if (!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(email)) { console.error('That is not a valid email address.'); process.exit(1); }
const u = db.prepare('SELECT id, ch_id, name, handle FROM users WHERE ch_id = ? OR handle = ? COLLATE NOCASE').get(ch, ch.replace(/^@/, ''));
if (!u) { console.error(`No channel "${ch}". Run with --list to see them.`); process.exit(1); }
const taken = db.prepare('SELECT id FROM users WHERE email = ? AND id != ?').get(email, u.id);
if (taken) { console.error('Another account already uses that email.'); process.exit(1); }

async function askHidden(q) {
  const rl = readline.createInterface({ input: process.stdin, output: process.stdout, terminal: true });
  const write = rl._writeToOutput;
  rl._writeToOutput = (s) => { if (s.includes(q)) write.call(rl, s); };
  const a = await new Promise((res) => rl.question(q, res));
  rl.close(); process.stdout.write('\n');
  return a;
}
let pw = process.env.CHANNEL_PASSWORD;
if (!pw) {
  if (!process.stdin.isTTY) { console.error('Set CHANNEL_PASSWORD or run in an interactive terminal.'); process.exit(1); }
  pw = await askHidden('New password (min 8 characters): ');
  const again = await askHidden('Repeat password: ');
  if (pw !== again) { console.error('Passwords do not match.'); process.exit(1); }
}
if (!pw || pw.length < 8) { console.error('Password must be at least 8 characters.'); process.exit(1); }
const hash = bcrypt.hashSync(pw, 10);
db.transaction(() => {
  db.prepare('UPDATE users SET email = ?, password_hash = ?, updated_at = ? WHERE id = ?').run(email, hash, Date.now(), u.id);
  db.prepare('DELETE FROM sessions WHERE user_id = ?').run(u.id);
})();
console.log(`Channel ${u.name} (@${u.handle}, ${u.ch_id}) can now sign in as ${email}.`);
