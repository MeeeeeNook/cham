import { getF, metaT } from '@/lib/lang';
import Link from 'next/link';
import { and, count, desc, eq, gte, sql } from 'drizzle-orm';
import { Fresh } from '@/components/portal';
import { ScanAttribution } from '@/components/scan-attribution';
import { ScanChart } from '@/components/scan-chart';
import { Bar, Empty } from '@/components/ui';
import { db, passports, products, scans } from '@/db';
import { pageWorkshop } from '@/lib/auth';
import { cityName } from '@/lib/format';
import { one, type SP } from '@/lib/query';
import { daysAgo, scansByDay, scanSummary } from '@/lib/stats';
export const generateMetadata = metaT('Thống kê');
export default async function Page({ params, searchParams }: { params: Promise<{ slug: string }>; searchParams: SP }) {
  const { T, t:tr, num } = await getF();
  const { workshop: w } = await pageWorkshop((await params).slug), d = one((await searchParams).ngay) === '90' ? 90 : one((await searchParams).ngay) === '7' ? 7 : 30;
  const wh = and(eq(scans.workshopId, w.id), gte(scans.createdAt, daysAgo(d)));
  const [days, cities, ps, t] = await Promise.all([scansByDay(d, eq(scans.workshopId, w.id)),
    db.select({ k: sql<string>`coalesce(${scans.city}, 'Không rõ')`, n: count() }).from(scans).where(wh).groupBy(sql`1`).orderBy(desc(count())).limit(10),
    db.select({ k: products.name, n: count() }).from(scans).innerJoin(passports, eq(passports.id, scans.passportId)).innerJoin(products, eq(products.id, passports.productId)).where(wh).groupBy(products.id).orderBy(desc(count())).limit(10),
    scanSummary(wh)]);
  const HB = ({ rows }: { rows: { k: string; n: number }[] }) => <ul className="hb">{rows.map((c) => <li key={c.k}><span>{c.k}</span><b className="num">{num(c.n)}</b><i style={{ width: `${(c.n / rows[0].n) * 100}%` }} /></li>)}</ul>;
  return <main className="page wide"><Fresh every={30} /><Bar title={T("Thống kê quét tem")}><div className="segx dt">{[7, 30, 90].map((x) => <Link key={x} href={`?ngay=${x}`} aria-current={x === d ? 'true' : undefined}>{T("{0} ngày", x)}</Link>)}</div></Bar><div className="stack l"><div className="chips mb">{[7, 30, 90].map((x) => <Link key={x} className="chip" href={`?ngay=${x}`} aria-current={x === d ? 'true' : undefined}>{T("{0} ngày", x)}</Link>)}</div>
    <div className="kpi"><div><span>{tr('Lượt mở hộ chiếu','Passport openings')}</span><b>{num(t.total)}</b><small>{T("trong {0} ngày", d)}</small></div><div><span>{tr('Mã trình duyệt khác nhau','Distinct browser tokens')}</span><b>{num(t.browsers)}</b><small>{tr('Không phải số người hay điện thoại','Not a person or device count')}</small></div></div>
    <ScanAttribution summary={t} demo={w.demo} t={tr} num={num} />
    <section className="panel"><h2>{tr("Lượt mở hộ chiếu mỗi ngày","Passport openings per day")}</h2><ScanChart key={d} data={days} /></section>
    {t.total ? <div className="dash half"><section className="panel"><h2>{tr("Khu vực mạng ước lượng","Approximate network locations")}</h2><HB rows={cities.map((c) => ({ ...c, k: T(cityName(c.k)) }))} /><p className="small muted">{T("Thành phố ước lượng từ địa chỉ mạng, có thể lệch.")}</p></section><section className="panel"><h2>{tr("Hộ chiếu được mở nhiều","Most opened passports")}</h2><HB rows={ps} /></section></div> : <Empty title={T("Chưa có lượt quét")} text={tr("Lượt mở của chủ hộ chiếu và thành viên xưởng đã đăng nhập không được tính.","Openings by signed-in owners and workshop members are not counted.")} />}</div></main>;
}
