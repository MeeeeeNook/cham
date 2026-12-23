import Link from 'next/link';
import { and, count, desc, eq, gte, sql } from 'drizzle-orm';
import { Bar, Bars, Empty, Kv } from '@/components/ui';
import { db, passports, products, scans } from '@/db';
import { pageWorkshop } from '@/lib/auth';
import { num } from '@/lib/format';
import { one, type SP } from '@/lib/query';
import { daysAgo, scansByDay } from '@/lib/stats';
export const metadata = { title: 'Thống kê' };
export default async function Page({ params, searchParams }: { params: Promise<{ slug: string }>; searchParams: SP }) {
  const { workshop: w } = await pageWorkshop((await params).slug), d = one((await searchParams).ngay) === '90' ? 90 : one((await searchParams).ngay) === '7' ? 7 : 30;
  const wh = and(eq(scans.workshopId, w.id), gte(scans.createdAt, daysAgo(d)));
  const [days, cities, ps, via, [t]] = await Promise.all([scansByDay(d, eq(scans.workshopId, w.id)),
    db.select({ k: sql<string>`coalesce(${scans.city}, 'Không rõ')`, n: count() }).from(scans).where(wh).groupBy(sql`1`).orderBy(desc(count())).limit(10),
    db.select({ k: products.name, n: count() }).from(scans).innerJoin(passports, eq(passports.id, scans.passportId)).innerJoin(products, eq(products.id, passports.productId)).where(wh).groupBy(products.id).orderBy(desc(count())).limit(10),
    db.select({ k: scans.via, n: count() }).from(scans).where(wh).groupBy(scans.via), db.select({ n: count(), p: sql<number>`count(distinct ${scans.visitor})::int` }).from(scans).where(wh)]);
  const nfc = via.find((v) => v.k === 'nfc')?.n ?? 0;
  return <main className="page"><Bar title="Thống kê quét tem" back={`/xuong/${w.slug}/them`} /><div className="stack l"><div className="chips">{[7, 30, 90].map((x) => <Link key={x} className="chip" href={`?ngay=${x}`} aria-current={x === d ? 'true' : undefined}>{x} ngày</Link>)}</div>
    <div className="figs"><div className="fig"><b>{num(t.n)}</b><span>lượt quét</span></div><div className="fig"><b>{num(t.p)}</b><span>người quét</span></div></div><div className="card stack s"><h3>Lượt quét mỗi ngày</h3><Bars data={days} label="Lượt quét mỗi ngày" /></div>
    {t.n ? <><section className="stack"><h2>Quét ở đâu</h2><div className="card"><Kv rows={cities.map((c) => [c.k, num(c.n)])} /></div><p className="small muted">Thành phố ước lượng từ địa chỉ mạng, có thể lệch.</p></section><section className="stack"><h2>Sản phẩm được quét nhiều</h2><div className="card"><Kv rows={ps.map((c) => [c.k, `${num(c.n)} lượt`])} /></div></section><p className="muted">{num(nfc)} lượt chạm NFC, {num(t.n - nfc)} lượt quét QR.</p></> : <Empty title="Chưa có lượt quét" text="Lượt quét của người trong cơ sở không được tính." />}</div></main>;
}
