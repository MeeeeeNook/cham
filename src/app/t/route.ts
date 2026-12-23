import { redirect } from 'next/navigation';
import { clientIp } from '@/lib/auth';
import { hit } from '@/lib/limit';
import { verifyTap } from '@/lib/tap';

export async function GET(req: Request) {
  const q = new URL(req.url).searchParams;
  if (!(await hit(`tap:${await clientIp()}`, 120, 600))) redirect('/tem?s=slow');
  const r = await verifyTap(q.get('e') ?? '', q.get('m') ?? '');
  redirect(r.state === 'ok' ? `/p/${r.code}?k=${r.proof}` : `/tem?s=${r.state}`);
}
