import { getF, metaT } from '@/lib/lang';
import Link from 'next/link';
import { and, count, desc, eq, gte, sql } from 'drizzle-orm';
import { Fresh } from '@/components/portal';
import { ScanChart } from '@/components/scan-chart';
import { Bar, Empty } from '@/components/ui';
import { db, passports, products, scans } from '@/db';
import { pageWorkshop } from '@/lib/auth';
import { cityName } from '@/lib/format';
import { one, type SP } from '@/lib/query';
import { daysAgo, scansByDay } from '@/lib/stats';
export const generateMetadata = metaT('Thống kê');
export default async function Page({ params, searchParams }: { params: Promise<{ slug: string }>; searchParams: SP }) {
  const { T, num } = await getF();
  const { workshop: w } = await pageWorkshop((await params).slug), d = one((await searchParams).ngay) === '90' ? 90 : one((await searchParams).ngay) === '7' ? 7 : 30;
  const wh = and(eq(scans.workshopId, w.id), gte(scans.createdAt, daysAgo(d)));
  const [days, cities, ps, via, [t]] = await Promise.all([scansByDay(d, eq(scans.workshopId, w.id)),
    db.select({ k: sql<string>`coalesce(${scans.city}, 'Không rõ')`, n: count() }).from(scans).where(wh).groupBy(sql`1`).orderBy(desc(count())).limit(10),
    db.select({ k: products.name, n: count() }).from(scans).innerJoin(passports, eq(passports.id, scans.passportId)).innerJoin(products, eq(products.id, passports.productId)).where(wh).groupBy(products.id).orderBy(desc(count())).limit(10),
    db.select({ k: scans.via, n: count() }).from(scans).where(wh).groupBy(scans.via), db.select({ n: count(), p: sql<number>`count(distinct ${scans.visitor})::int` }).from(scans).where(wh)]);
  const nfc = via.find((v) => v.k === 'nfc')?.n ?? 0;
  const HB = ({ rows }: { rows: { k: string; n: number }[] }) => <ul className="hb">{rows.map((c) => <li key={c.k}><span>{c.k}</span><b className="num">{num(c.n)}</b><i style={{ width: `${(c.n / rows[0].n) * 100}%` }} /></li>)}</ul>;
  return <main className="page wide"><Fresh every={30} /><Bar title={T("Thống kê quét tem")}><div className="segx dt">{[7, 30, 90].map((x) => <Link key={x} href={`?ngay=${x}`} aria-current={x === d ? 'true' : undefined}>{T("{0} ngày", x)}</Link>)}</div></Bar><div className="stack l"><div className="chips mb">{[7, 30, 90].map((x) => <Link key={x} className="chip" href={`?ngay=${x}`} aria-current={x === d ? 'true' : undefined}>{T("{0} ngày", x)}</Link>)}</div>
    {t.n > 0 && <p className="lead" style={{ fontSize: 18 }}>{T("{0} ngày qua có {1} người quét tem của xưởng, nhiều nhất là {2}, đông nhất ở {3}.", d, num(t.p), ps[0]?.k ?? '', T(cityName(cities.find((x) => x.k !== 'Không rõ')?.k ?? 'Không rõ')))}</p>}
    <div className="kpi"><div><span>{T("Lượt quét")}</span><b>{num(t.n)}</b><small>{T("trong {0} ngày", d)}</small></div><div><span>{T("Người quét")}</span><b>{num(t.p)}</b><small>{T("mỗi điện thoại chỉ đếm một lần")}</small></div><div><span>{T("Quét QR")}</span><b>{num(t.n - nfc)}</b><small>{T("bằng camera")}</small></div><div><span>{T("Chạm NFC")}</span><b>{num(nfc)}</b><small>{T("tem chống chép")}</small></div></div>
    <section className="panel"><h2>{T("Lượt quét mỗi ngày")}</h2><ScanChart key={d} data={days} /></section>
    {t.n ? <div className="dash half"><section className="panel"><h2>{T("Quét ở đâu")}</h2><HB rows={cities.map((c) => ({ ...c, k: T(cityName(c.k)) }))} /><p className="small muted">{T("Thành phố ước lượng từ địa chỉ mạng, có thể lệch.")}</p></section><section className="panel"><h2>{T("Món được quét nhiều")}</h2><HB rows={ps} /></section></div> : <Empty title={T("Chưa có lượt quét")} text={T("Lượt quét của người trong xưởng không được tính.")} />}</div></main>;
}
