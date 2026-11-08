import type Database from 'better-sqlite3';
import { unusableHash } from './auth';

/** The 8 house channels. They start with no videos and no usable login (random password hash, no email). */
export const SEED_CHANNELS = [
  { ch: 'wl-pictures', name: 'Wunderland Pictures', handle: 'wunderlandpictures', mono: 'WP', subs: 2410000, joined: '2019-03-14', location: 'Los Angeles, California', verified: 1, banner: 0,
    about: 'Feature-length cinema, restored and re-framed for the archive. We do not follow audiences. We build rooms they want to sit in.\n\nNew films every season. Subtitles on every release that has a script.',
    links: ['wunderland.pictures/archive', 'wunderland.pictures/press'] },
  { ch: 'hexagon', name: 'Hexagon Animation Bureau', handle: 'hexagonbureau', mono: 'HX', subs: 884000, joined: '2019-11-02', location: 'Amsterdam, Netherlands', verified: 1, banner: 1,
    about: 'Six sides. One discipline. Short-form animation from an operating group that treats every frame as infrastructure.', links: ['hexagon.bureau/reel'] },
  { ch: 'llama', name: 'Department of Llamas', handle: 'deptofllamas', mono: 'DL', subs: 312400, joined: '2020-06-21', location: 'Patagonia (remote office)', verified: 0, banner: 2,
    about: 'The only department in the group with no quarterly targets. We document llama affairs with precision execution and relentless nonsense.', links: ['llama.dept/memos'] },
  { ch: 'pearl', name: 'Pearl Nature Division', handle: 'pearlnature', mono: 'PN', subs: 158000, joined: '2021-04-09', location: 'Oslo, Norway', verified: 0, banner: 3,
    about: 'Quiet footage. Slow systems. Nature, observed at the speed it actually moves.', links: [] },
  { ch: 'monolith', name: 'Monolith Trailers', handle: 'monolithtrailers', mono: 'MT', subs: 1020000, joined: '2019-08-30', location: 'London, United Kingdom', verified: 1, banner: 4,
    about: 'Two minutes or less. Every trailer, catalogued. A standing record of what is coming next.', links: ['monolith.trailers/calendar'] },
  { ch: 'ledger', name: 'The Quiet Ledger', handle: 'thequietledger', mono: 'QL', subs: 64300, joined: '2022-01-17', location: 'Washington, D.C.', verified: 0, banner: 5,
    about: 'Public-domain film, archival footage and engineering history. The record, kept carefully.', links: ['quietledger.archive'] },
  { ch: 'signals', name: 'Systems & Signals', handle: 'systemsandsignals', mono: 'SS', subs: 497000, joined: '2020-02-11', location: 'Seoul, South Korea', verified: 1, banner: 6,
    about: 'Science fiction, production breakdowns and orbital footage. How the future gets built — in public.', links: ['signals.systems/briefings'] },
  { ch: 'graphite', name: 'Graphite Motion Lab', handle: 'graphitemotion', mono: 'GM', subs: 229000, joined: '2023-05-05', location: 'Berlin, Germany', verified: 0, banner: 7,
    about: 'Vertical studies, loops and ten-second experiments. Motion in monochrome.', links: [] },
];

/** Idempotent: inserts any missing house channel (matched by channel id), never modifies or re-creates existing rows. */
export function seedChannels(d: Database.Database): number {
  const exists = d.prepare('SELECT 1 FROM users WHERE ch_id = ?');
  const ins = d.prepare(
    `INSERT OR IGNORE INTO users (ch_id, email, password_hash, name, handle, mono, about, location, links, verified, banner_style, base_subs, is_seed, created_at)
     VALUES (?, NULL, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 1, ?)`
  );
  let n = 0;
  for (const c of SEED_CHANNELS) {
    if (exists.get(c.ch)) continue;
    const r = ins.run(c.ch, unusableHash(), c.name, c.handle, c.mono, c.about, c.location, JSON.stringify(c.links), c.verified, c.banner, c.subs, Date.parse(c.joined + 'T12:00:00Z'));
    n += r.changes;
  }
  return n;
}
