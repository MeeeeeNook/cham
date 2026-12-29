import Link from 'next/link';
import { and, asc, count, eq, gt, gte, inArray, isNotNull, isNull, sql } from 'drizzle-orm';
import { Hub } from '@/components/hub';
import { Icon } from '@/components/icon';
import { ScanChart } from '@/components/scan-chart';
import { Bar } from '@/components/ui';
import { comments, db, posts, products, reports, passports, scans, subscriptions, users, workshops } from '@/db';
import { pageAdmin } from '@/lib/auth';
import { ago, money, num, REPORT_REASON } from '@/lib/format';
import { daysAgo, scansByDay } from '@/lib/stats';
export const metadata = { title: 'Quản trị' };
type Job = { what: string; name: string; at: Date; href: string };
export default async function Page({ searchParams }: { searchParams: Promise<{ that?: string }> }) {
  await pageAdmin();
  const that = (await searchParams).that === '1'; // chỉ đếm xưởng và tài khoản do người dùng tự tạo
  const now = new Date(), real = that ? and(eq(workshops.demo, false), isNull(workshops.nap)) : undefined, top = 6;
  const [ws, ed, ps, bs, gs, rs, cs] = await Promise.all([
    db.select({ id: workshops.id, name: workshops.name, at: workshops.createdAt }).from(workshops).where(eq(workshops.status, 'pending')).orderBy(asc(workshops.createdAt)).limit(top),
    db.select({ id: workshops.id, name: workshops.name, at: workshops.createdAt }).from(workshops).where(isNotNull(workshops.pending)).limit(top),
    db.select({ id: products.id, name: products.name, at: products.submittedAt, up: products.updatedAt }).from(products).where(eq(products.status, 'pending')).orderBy(asc(products.submittedAt)).limit(top),
    db.select({ id: posts.id, name: posts.title, at: posts.updatedAt }).from(posts).where(eq(posts.status, 'pending')).orderBy(asc(posts.updatedAt)).limit(top),
    db.select({ id: subscriptions.id, name: workshops.name, at: subscriptions.createdAt }).from(subscriptions).innerJoin(workshops, eq(workshops.id, subscriptions.workshopId)).where(eq(subscriptions.status, 'pending')).orderBy(asc(subscriptions.createdAt)).limit(top),
    db.select({ id: reports.id, name: reports.reason, at: reports.createdAt }).from(reports).where(eq(reports.status, 'open')).orderBy(asc(reports.createdAt)).limit(top),
    db.select({ id: comments.id, name: comments.body, at: comments.createdAt }).from(comments).where(and(gt(comments.flags, 0), eq(comments.hidden, false))).limit(top)]);
  const jobs: Job[] = [...ws.map((x) => ({ what: 'Gọi xác minh xưởng', name: x.name, at: x.at, href: `/quan-tri/co-so/${x.id}` })), ...ed.map((x) => ({ what: 'Đọc phần xưởng vừa sửa', name: x.name, at: now, href: `/quan-tri/co-so/${x.id}` })), ...ps.map((x) => ({ what: 'Duyệt sản phẩm', name: x.name, at: x.at ?? x.up, href: `/quan-tri/san-pham/${x.id}` })), ...bs.map((x) => ({ what: 'Duyệt bài viết', name: x.name, at: x.at, href: `/quan-tri/noi-dung/${x.id}` })), ...gs.map((x) => ({ what: 'Xem tiền gói đã vào chưa', name: x.name, at: x.at, href: '/quan-tri/goi' })), ...rs.map((x) => ({ what: 'Xem báo cáo', name: REPORT_REASON[x.name as keyof typeof REPORT_REASON] ?? '', at: x.at, href: '/quan-tri/bao-cao' })), ...cs.map((x) => ({ what: 'Bình luận bị báo xấu', name: x.name.slice(0, 60), at: x.at, href: '/quan-tri/binh-luan' }))].sort((a, b) => +a.at - +b.at);
  const [[u], [w], [p], [s], [sub], days] = await Promise.all([
    db.select({ n: count() }).from(users).where(that ? and(eq(users.demo, false), isNull(users.nap)) : undefined), db.select({ n: count() }).from(workshops).where(and(real, eq(workshops.status, 'approved'))),
    db.select({ n: count(), own: count(passports.ownerId) }).from(passports).innerJoin(workshops, and(eq(workshops.id, passports.workshopId), real)),
    db.select({ n: count() }).from(scans).innerJoin(workshops, and(eq(workshops.id, scans.workshopId), real)).where(gte(scans.createdAt, daysAgo(30))),
    db.select({ n: sql<number>`count(distinct ${subscriptions.workshopId})::int`, t: sql<number>`coalesce(sum(${subscriptions.amount}), 0)::bigint` }).from(subscriptions).innerJoin(workshops, and(eq(workshops.id, subscriptions.workshopId), real)).where(and(eq(subscriptions.status, 'active'), eq(subscriptions.gift, false), gt(subscriptions.endsAt, now))),
    scansByDay(30, that ? inArray(scans.workshopId, db.select({ id: workshops.id }).from(workshops).where(real)) : undefined)]);
  const F = ({ v, t }: { v: string; t: string }) => <div className="fig"><b>{v}</b><span>{t}</span></div>;
  return <main className="page wide"><Hub title="Quản trị" sub={jobs.length ? `${jobs.length} việc đang chờ` : 'Không còn việc nào đang chờ'} chip={{ href: '/quan-tri/nfc', t: 'Ghi chip NFC', s: 'Ghi cho mọi xưởng' }} tiles={[{ href: '/quan-tri/san-pham', icon: 'box', t: 'Duyệt hàng', s: ps.length ? `${ps.length} món chờ` : 'Đã duyệt hết' }, { href: '/quan-tri/co-so', icon: 'store', t: 'Nhà bán', s: ws.length ? `${ws.length} xưởng chờ` : 'Hồ sơ, gói cước' }]} /><div className="dt"><Bar title="Quản trị"><Link className="btn alt sm" href="/">Về trang chủ</Link></Bar></div><div className="stack l"><section className="stack"><h2>Cần xử lý</h2>{jobs.length ? <div className="list">{jobs.slice(0, 12).map((j) => <Link key={j.href + j.name} href={j.href}><span className="grow"><b className="b">{j.what}</b><span className="muted" style={{ display: 'block' }}>{j.name}</span></span><span className="small muted">{+j.at === +now ? '' : ago(j.at)}</span><Icon n="next" s={20} /></Link>)}</div> : <p className="card">Không còn việc nào đang chờ.</p>}</section>
    <div className="list"><a href="/giai-thich-cham.pdf"><span style={{ color: 'var(--cham)' }}><Icon n="order" /></span><span className="grow"><b className="b">Giải thích toàn bộ web</b><span className="small muted" style={{ display: 'block' }}>PDF, đọc trước khi bắt đầu</span></span><Icon n="next" s={20} /></a><Link href="/quan-tri/danh-ba"><span style={{ color: 'var(--cham)' }}><Icon n="grid" /></span><span className="grow">Danh bạ trang</span><Icon n="next" s={20} /></Link></div>
    <div className="figs"><F v={num(w.n)} t="xưởng hoạt động" /><F v={num(sub.n)} t="xưởng trả phí" /><F v={num(p.n)} t="hộ chiếu đã cấp" /><F v={num(p.own)} t="hộ chiếu có chủ" /><F v={num(s.n)} t="lượt quét 30 ngày" /><F v={num(u.n)} t="tài khoản" /><F v={money(Number(sub.t))} t="tiền gói đang hiệu lực" /></div>
    <nav className="chips" aria-label="Phạm vi đếm"><Link className="chip" href="/quan-tri" aria-current={that ? undefined : 'true'}>Tất cả</Link><Link className="chip" href="/quan-tri?that=1" aria-current={that ? 'true' : undefined}>Tự đăng ký</Link></nav><section className="panel"><h2>Lượt quét mỗi ngày</h2><ScanChart data={days} /></section></div></main>;
}
