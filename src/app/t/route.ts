import { randomBytes } from 'node:crypto';
import { cookies } from 'next/headers';
import { redirect } from 'next/navigation';
import { clientIp } from '@/lib/auth';
import { hit } from '@/lib/limit';
import { TAP, verifyTap } from '@/lib/tap';

export async function GET(req: Request) {
  const q = new URL(req.url).searchParams, once = randomBytes(8).toString('hex');
  if (!(await hit(`tap:${await clientIp()}`, 120, 600))) redirect('/tem?s=slow');
  const r = await verifyTap(q.get('e') ?? '', q.get('m') ?? '', once);
  if (r.state !== 'ok') redirect(`/tem?s=${r.state}`);
  (await cookies()).set(TAP, once, { httpOnly: true, sameSite: 'lax', secure: process.env.NODE_ENV === 'production' && !req.url.startsWith('http://localhost'), path: '/', maxAge: 600 });
  redirect(`/p/${r.code}?k=${r.proof}`);
}
