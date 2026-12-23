import Link from 'next/link';
import { notFound } from 'next/navigation';
import { and, count, desc, eq, gt, gte, inArray, sql } from 'drizzle-orm';
import { LangProvider } from '@/components/lang';
import { Bar, Bars, Kv } from '@/components/ui';
import { db, orders, passports, reports, scans, villageManagers, workshops } from '@/db';
import { pageUser } from '@/lib/auth';
import { money, num, REPORT_REASON, when } from '@/lib/format';
import { showCode } from '@/lib/passport';
import { one, type SP } from '@/lib/query';
import { daysAgo, scansByDay } from '@/lib/stats';
export const metadata = { title: 'Số liệu làng nghề', robots: { index: false } };
/** Dành cho ban quản lý làng nghề và sở ngành: số liệu tổng hợp, không có thông tin khách hàng. */
export default async function Page({ searchParams }: { searchParams: SP }) {
  const u = await pageUser('/lang');
  const ms = await db.query.villageManagers.findMany({ where: eq(villageManagers.userId, u.id), with: { village: true } });
  if (!ms.length) notFound();
  const want = one((await searchParams).lang_nghe);
  const v = (ms.find((m) => m.village.slug === want) ?? ms[0]).village;
  const ws = await db.select({ id: workshops.id, name: workshops.name, slug: workshops.slug }).from(workshops).where(and(eq(workshops.villageId, v.id), eq(workshops.status, 'approved')));
  const ids = ws.map((w) => w.id), none = !ids.length;
  const [[p], [s], [o], days, per, cities, hot, rs] = none ? [[{ n: 0, own: 0 }], [{ n: 0 }], [{ n: 0, t: 0 }], [], [], [], [], []] : await Promise.all([
    db.select({ n: count(), own: count(passports.ownerId) }).from(passports).where(inArray(passports.workshopId, ids)),
    db.select({ n: count() }).from(scans).where(and(inArray(scans.workshopId, ids), gte(scans.createdAt, daysAgo(30)))),
    db.select({ n: count(), t: sql<number>`coalesce(sum(${orders.total}), 0)::bigint` }).from(orders).where(and(inArray(orders.workshopId, ids), eq(orders.status, 'done'), gte(orders.doneAt, daysAgo(30)))),
    scansByDay(30, inArray(scans.workshopId, ids)),
    db.select({ id: passports.workshopId, n: count() }).from(passports).where(inArray(passports.workshopId, ids)).groupBy(passports.workshopId),
    db.select({ k: sql<string>`coalesce(${scans.city}, 'Không rõ')`, n: count() }).from(scans).where(and(inArray(scans.workshopId, ids), gte(scans.createdAt, daysAgo(30)))).groupBy(sql`1`).orderBy(desc(count())).limit(8),
    db.select({ code: passports.code, w: passports.workshopId, c: sql<number>`count(distinct ${scans.city})::int`, n: sql<number>`count(distinct ${scans.visitor})::int` }).from(scans).innerJoin(passports, eq(passports.id, scans.passportId)).where(and(inArray(scans.workshopId, ids), gt(scans.createdAt, daysAgo(7)))).groupBy(passports.id).having(sql`count(distinct ${scans.city}) >= 4 or count(distinct ${scans.visitor}) >= 30`).limit(20),
    db.select({ id: reports.id, reason: reports.reason, code: reports.code, at: reports.createdAt }).from(reports).where(inArray(reports.workshopId, ids)).orderBy(desc(reports.createdAt)).limit(10)]);
  const name = new Map(ws.map((w) => [w.id, w.name])), n = new Map(per.map((x) => [x.id, x.n]));
  return <LangProvider lang="vi"><main className="page wide" lang="vi"><Bar title={`Làng ${v.name}`} back="/tai-khoan" /><div className="stack l">
    {ms.length > 1 && <div className="chips">{ms.map((m) => <Link key={m.villageId} className="chip" href={`?lang_nghe=${m.village.slug}`} aria-current={m.villageId === v.id ? 'true' : undefined}>{m.village.name}</Link>)}</div>}
    {none && <p className="msg info">Chưa có cơ sở nào của làng được duyệt trên CHẠM.</p>}
    <div className="figs"><div className="fig"><b>{num(ws.length)}</b><span>cơ sở tham gia</span></div><div className="fig"><b>{num(p.n)}</b><span>hộ chiếu đã cấp</span></div><div className="fig"><b>{num(s.n)}</b><span>lượt quét 30 ngày</span></div><div className="fig"><b>{num(p.own)}</b><span>món đồ đã có chủ</span></div></div>
    <p className="card">30 ngày qua có {num(o.n)} đơn hoàn tất, tiền hàng {money(Number(o.t))}.</p>
    {hot.length > 0 && <section className="stack"><h2>Tem có dấu hiệu bị sao chép</h2><div className="list">{hot.map((h) => <Link key={h.code} href={`/p/${h.code}`}><span className="grow"><b className="b num">{showCode(h.code)}</b><span className="small muted" style={{ display: 'block' }}>{name.get(h.w)}. {h.n} người ở {h.c} nơi trong 7 ngày</span></span></Link>)}</div></section>}
    {days.length > 0 && <div className="card stack s"><h2>Lượt quét mỗi ngày</h2><Bars data={days} label="Lượt quét mỗi ngày" /></div>}
    {cities.length > 0 && <section className="stack"><h2>Khách quét ở đâu</h2><div className="card"><Kv rows={cities.map((c) => [c.k, num(c.n)])} /></div></section>}
    {ws.length > 0 && <section className="stack"><h2>Cơ sở</h2><div className="list">{ws.map((w) => <Link key={w.id} href={`/co-so/${w.slug}`}><span className="grow b">{w.name}</span><span className="small muted">{num(n.get(w.id) ?? 0)} hộ chiếu</span></Link>)}</div></section>}
    {rs.length > 0 && <section className="stack"><h2>Phản ánh gần đây</h2><div className="list">{rs.map((r) => <div key={r.id}><span className="grow">{REPORT_REASON[r.reason as keyof typeof REPORT_REASON]}<span className="small muted" style={{ display: 'block' }}>{r.code ? showCode(r.code) : ''} {when(r.at)}</span></span></div>)}</div></section>}
  </div></main></LangProvider>;
}
