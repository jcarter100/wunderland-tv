import { getCurrentUser } from '@/lib/auth';
import { json } from '@/lib/api';
import { bootstrap } from '@/lib/state';

export const dynamic = 'force-dynamic';

export async function GET() {
  return json(bootstrap(await getCurrentUser()));
}
