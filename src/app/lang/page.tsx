import Link from 'next/link';
import { notFound } from 'next/navigation';
import { and, count, desc, eq, gt, gte, inArray, sql } from 'drizzle-orm';
import { LangProvider } from '@/components/lang';
import { Bar, Bars, Kv } from '@/components/ui';
import { db, passports, reports, scans, users, villageManagers, workshops } from '@/db';
import { pageUser } from '@/lib/auth';
import { cityName, num, REPORT_REASON, when } from '@/lib/format';
import { showCode } from '@/lib/passport';
import { one, type SP } from '@/lib/query';
import { daysAgo, scansByDay, scanSummary, scanNotFlagged } from '@/lib/stats';
export const metadata = { title: 'Số liệu làng nghề', robots: { index: false } };
/** Dành cho ban quản lý làng nghề và sở ngành: số liệu tổng hợp, không có thông tin khách hàng. */
export default async function Page({ searchParams }: { searchParams: SP }) {
  const u = await pageUser('/lang');
  const ms = await db.query.villageManagers.findMany({ where: eq(villageManagers.userId, u.id), with: { village: true } });
  if (!ms.length) notFound();
  const want = one((await searchParams).lang_nghe);
  const v = (ms.find((m) => m.village.slug === want) ?? ms[0]).village;
  const ws = await db.select({ id: workshops.id, name: workshops.name, slug: workshops.slug, demo:workshops.demo }).from(workshops).where(and(eq(workshops.villageId, v.id), eq(workshops.status, 'approved')));
  const ids = ws.map(w=>w.id), realIds=ws.filter(w=>!w.demo).map(w=>w.id), demoIds=ws.filter(w=>w.demo).map(w=>w.id), none=!ids.length;
  const realScope=inArray(scans.workshopId,realIds), demoScope=inArray(scans.workshopId,demoIds), realOpen=and(realScope,scanNotFlagged);
  const [[p], s, demo, days, per, cities, hot, rs] = await Promise.all([
    db.select({ n: count(), own: sql<number>`count(${passports.ownerId}) filter (where ${users.demo}=false and ${users.guest}=false)::int` }).from(passports).leftJoin(users,eq(users.id,passports.ownerId)).where(inArray(passports.workshopId,realIds)),
    scanSummary(and(realScope,gte(scans.createdAt,daysAgo(30)))),
    scanSummary(and(demoScope,gte(scans.createdAt,daysAgo(30)))),
    scansByDay(30,realOpen),
    db.select({ id: passports.workshopId, n: count() }).from(passports).where(inArray(passports.workshopId, ids)).groupBy(passports.workshopId),
    db.select({ k: sql<string>`coalesce(${scans.city}, 'Không rõ')`, n: count() }).from(scans).where(and(realOpen,gte(scans.createdAt, daysAgo(30)))).groupBy(sql`1`).orderBy(desc(count())).limit(8),
    db.select({ code: passports.code, w: passports.workshopId, c: sql<number>`count(distinct ${scans.city})::int`, n: sql<number>`count(distinct ${scans.visitor})::int` }).from(scans).innerJoin(passports, eq(passports.id, scans.passportId)).where(and(inArray(scans.workshopId, ids), gt(scans.createdAt, daysAgo(7)))).groupBy(passports.id).having(sql`count(distinct ${scans.city}) >= 4 or count(distinct ${scans.visitor}) >= 30`).limit(20),
    db.select({ id: reports.id, reason: reports.reason, code: reports.code, at: reports.createdAt, w:reports.workshopId }).from(reports).where(inArray(reports.workshopId, ids)).orderBy(desc(reports.createdAt)).limit(10)]);
  const name = new Map(ws.map(w=>[w.id,w.name])), n=new Map(per.map(x=>[x.id,x.n])), demoSet=new Set(demoIds);
  return <LangProvider lang="vi"><main className="page wide" lang="vi"><Bar title={`Làng ${v.name}`} back="/tai-khoan" /><div className="stack l">
    {ms.length > 1 && <div className="chips">{ms.map((m) => <Link key={m.villageId} className="chip" href={`?lang_nghe=${m.village.slug}`} aria-current={m.villageId === v.id ? 'true' : undefined}>{m.village.name}</Link>)}</div>}
    {none && <p className="msg info">Chưa có xưởng nào của làng được duyệt trên CHẠM.</p>}
    <div className="figs"><div className="fig"><b>{num(realIds.length)}</b><span>xưởng được duyệt, không gắn demo</span></div><div className="fig"><b>{num(p.n)}</b><span>hộ chiếu đã cấp</span></div><div className="fig"><b>{num(s.notFlagged)}</b><span>lượt mở 30 ngày chưa đánh dấu thử nghiệm</span></div><div className="fig"><b>{num(p.own)}</b><span>hộ chiếu có chủ không gắn demo/xem thử</span></div></div>
    <p className="small muted" data-village-scan-context>{num(demoIds.length)} xưởng minh họa, {num(demo.total)} lượt mở minh họa trong 30 ngày; {num(s.knownTest)} lượt thử nghiệm tại xưởng không gắn demo; {num(s.legacyContext)} lượt cũ chưa rõ bối cảnh. Những con số này không xác nhận số người, khách mua hay sự tham gia thực tế.</p><p className="small muted">Nguồn tại xưởng không gắn demo: {num(s.link)} QR / đường dẫn, {num(s.registered)} NFC đăng ký, {num(s.simulated)} NFC mô phỏng, {num(s.legacyNfc)} NFC cũ chưa phân loại. NFC đăng ký xác nhận dữ liệu số, không chứng minh chip vật lý đã được kiểm tra.</p>
    {hot.length > 0 && <section className="stack"><h2>Lượt mở bất thường, cần đối chiếu</h2><div className="list">{hot.map((h) => <Link key={h.code} href={`/p/${h.code}`}><span className="grow"><b className="b num">{showCode(h.code)}</b><span className="small muted" style={{ display: 'block' }}>{name.get(h.w)}{demoSet.has(h.w) ? " (minh họa)" : ""}. {h.n} mã trình duyệt và {h.c} thành phố ước lượng trong 7 ngày. Có thể gồm thử nghiệm; không chứng minh sao chép.</span></span></Link>)}</div></section>}
    {days.length > 0 && <div className="card stack s"><h2>Lượt mở chưa đánh dấu thử nghiệm mỗi ngày</h2><Bars data={days} label="Lượt mở chưa đánh dấu thử nghiệm mỗi ngày" /></div>}
    {cities.length > 0 && <section className="stack"><h2>Khu vực mạng ước lượng</h2><div className="card"><Kv rows={cities.map((c) => [cityName(c.k), num(c.n)])} /></div></section>}
    {ws.length > 0 && <section className="stack"><h2>Xưởng</h2><div className="list">{ws.map((w) => <Link key={w.id} href={`/nha-ban/${w.slug}`}><span className="grow b">{w.name}{w.demo ? " (minh họa)" : ""}</span><span className="small muted">{num(n.get(w.id) ?? 0)} hộ chiếu</span></Link>)}</div></section>}
    {rs.length > 0 && <section className="stack"><h2>Phản ánh gần đây</h2><div className="list">{rs.map((r) => <div key={r.id}><span className="grow">{REPORT_REASON[r.reason as keyof typeof REPORT_REASON]}{r.w && demoSet.has(r.w) ? " (minh họa)" : ""}<span className="small muted" style={{ display: 'block' }}>{r.code ? showCode(r.code) : ''} {when(r.at)}</span></span></div>)}</div></section>}
  </div></main></LangProvider>;
}
