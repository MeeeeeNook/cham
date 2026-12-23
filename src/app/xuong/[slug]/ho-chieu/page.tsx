import Link from 'next/link';
import { redirect } from 'next/navigation';
import { and, desc, eq } from 'drizzle-orm';
import { Icon } from '@/components/icon';
import { Bar, Empty, Pager, Thumb } from '@/components/ui';
import { batches, db, passports } from '@/db';
import { pageWorkshop } from '@/lib/auth';
import { day, num } from '@/lib/format';
import { cleanCode, planOf } from '@/lib/passport';
import { one, pageNo, type SP } from '@/lib/query';
export const metadata = { title: 'Hộ chiếu' };
const N = 30;
export default async function Page({ params, searchParams }: { params: Promise<{ slug: string }>; searchParams: SP }) {
  const { workshop: w } = await pageWorkshop((await params).slug), b = `/xuong/${w.slug}`, s = await searchParams, ma = cleanCode(one(s.ma)).slice(0, 10), page = pageNo(one(s.trang));
  let miss = false;
  if (ma) { const [p] = await db.select({ code: passports.code }).from(passports).where(and(eq(passports.workshopId, w.id), eq(passports.code, ma))); if (p) redirect(`${b}/ho-chieu/${p.code}`); miss = true; }
  const [plan, rows] = await Promise.all([planOf(w.id), db.query.batches.findMany({ where: eq(batches.workshopId, w.id), orderBy: desc(batches.createdAt), limit: N + 1, offset: (page - 1) * N, with: { product: { with: { images: { orderBy: (i, { asc }) => asc(i.position), limit: 1 } } } } })]);
  return <main className="page"><Bar title="Hộ chiếu" /><div className="stack">
    <Link className="btn" href={`${b}/ho-chieu/cap`}><Icon n="plus" s={22} />Cấp hộ chiếu mới</Link><p className="small muted" style={{ textAlign: 'center' }}>{plan.limit < 1e6 ? `Gói ${plan.name} còn ${num(plan.left)} hộ chiếu` : `Gói ${plan.name}, không giới hạn`}</p>
    <form className="row"><input className="in grow" name="ma" placeholder="Tìm theo mã 10 ký tự" aria-label="Mã hộ chiếu" autoCapitalize="characters" autoComplete="off" defaultValue={ma} /><button className="btn alt">Tìm</button></form>{miss && <p className="msg warn">Không có hộ chiếu nào của cơ sở mang mã {ma}.</p>}
    {rows.length ? <><h2 style={{ marginTop: 12 }}>Các lô đã cấp</h2><div className="list">{rows.slice(0, N).map((x) => <Link key={x.id} href={`${b}/ho-chieu/lo/${x.id}`}><Thumb id={x.product.images[0]?.imageId} craft={x.product.craft} /><span className="grow"><b className="b">{x.product.name}</b><span className="small muted" style={{ display: 'block' }}>{x.quantity} chiếc, {day(x.createdAt)}</span></span><Icon n="next" s={20} /></Link>)}</div><Pager page={page} more={rows.length > N} href={(p) => `?trang=${p}`} /></> : <Empty title="Chưa cấp hộ chiếu nào" text="Mỗi món đồ có một mã riêng. Cấp xong là in tem được ngay." />}
  </div></main>;
}
