import { and, eq, gt } from 'drizzle-orm';
import { cookies, headers } from 'next/headers';
import { db, notifications, passports, scans } from '@/db';
import { clientIp } from '@/lib/auth';
import { hit } from '@/lib/limit';
import { notify, staffOf } from '@/lib/notify';
import { riskOf, scansOf, showCode } from '@/lib/passport';
import { readProof } from '@/lib/tap';
import { sha, token } from '@/lib/util';

const none = () => new Response(null, { status: 204 });
export async function POST(req: Request) {
  if (!['same-origin', null].includes(req.headers.get('sec-fetch-site'))) return none();
  const { code, k, c } = (await req.json().catch(() => ({}))) as { code?: string; k?: string; c?: boolean };
  if (typeof code !== 'string' || code.length > 20) return none();
  if (!(await hit(`scan:${await clientIp()}`, 120, 600))) return none();
  const [p] = await db.select({ id: passports.id, workshopId: passports.workshopId }).from(passports).where(eq(passports.code, code));
  if (!p) return none();
  const jar = await cookies();
  let v = jar.get('cham_v')?.value;
  if (!v) { v = token(); jar.set('cham_v', v, { httpOnly: true, sameSite: 'lax', secure: process.env.NODE_ENV === 'production', maxAge: 31536000, path: '/' }); }
  const visitor = sha(v).slice(0, 24);
  const [dup] = await db.select({ id: scans.id }).from(scans).where(and(eq(scans.passportId, p.id), eq(scans.visitor, visitor), gt(scans.createdAt, new Date(Date.now() - 20000)))).limit(1);
  const via = c === true || (await readProof(code, k))?.fresh ? 'nfc' as const : 'qr' as const;
  // Máy vừa mở trang này xong, như lúc thẻ chạm hai nhịp: không tính thêm.
  if (dup) return Response.json({ ...(await scansOf(p.id)), via });
  const h = await headers();
  const city = h.get('x-vercel-ip-city');
  await db.insert(scans).values({ passportId: p.id, workshopId: p.workshopId, via, visitor, city: city ? decodeURIComponent(city) : null, country: h.get('x-vercel-ip-country') });
  if ((await riskOf(p.id)).watch) {
    const href = `/xuong/canh-bao/${code}`;
    const [told] = await db.select({ id: notifications.id }).from(notifications).where(and(eq(notifications.href, href), gt(notifications.createdAt, new Date(Date.now() - 7 * 864e5)))).limit(1);
    if (!told) await notify(await staffOf(p.workshopId), { title: 'Một tem có dấu hiệu bị sao chép', body: `Hộ chiếu ${showCode(code)} được quét ở nhiều nơi trong 7 ngày qua. Kiểm tra giúp nhé.`, href });
  }
  return Response.json({ ...(await scansOf(p.id)), via });
}
