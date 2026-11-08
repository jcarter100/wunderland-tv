import { db } from '@/lib/db';
import { body, err, json, str } from '@/lib/api';
import { guard } from '@/lib/guard';
import { getChannelByChId, userIdOfCh } from '@/lib/catalog';

/** Subscribe / unsubscribe ({ ch, on }) or change the bell ({ ch, bell: all | personalized | none }). */
export async function POST(req: Request) {
  const g = await guard(req, { auth: true, limit: 'write', why: 'Sign in to subscribe.' });
  if (g.res) return g.res;
  const b = await body(req);
  const chId = str(b.ch, 64);
  const cid = userIdOfCh(chId);
  if (!cid) return err('Channel not found.', 404);
  if (cid === g.me!.id) return err('You can’t subscribe to your own channel.');
  const d = db();
  if (b.bell !== undefined) {
    if (!['all', 'personalized', 'none'].includes(String(b.bell))) return err('Bad notification setting.');
    d.prepare('UPDATE subscriptions SET bell = ? WHERE user_id = ? AND channel_id = ?').run(String(b.bell), g.me!.id, cid);
  } else if (b.on) d.prepare("INSERT OR IGNORE INTO subscriptions (user_id, channel_id, bell) VALUES (?,?, 'personalized')").run(g.me!.id, cid);
  else d.prepare('DELETE FROM subscriptions WHERE user_id = ? AND channel_id = ?').run(g.me!.id, cid);
  return json({ ok: true, channel: getChannelByChId(chId) });
}
