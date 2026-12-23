import Link from 'next/link';
import { and, count, eq, gt, gte, sql } from 'drizzle-orm';
import { Icon } from '@/components/icon';
import { Bar, Bars } from '@/components/ui';
import { db, products, reports, orders, passports, scans, subscriptions, users, workshops } from '@/db';
import { pageAdmin } from '@/lib/auth';
import { money, num } from '@/lib/format';
import { daysAgo, revenue, scansByDay } from '@/lib/stats';
export const metadata = { title: 'Quản trị' };
export default async function Page() {
  await pageAdmin();
  const [[q1], [q2], [q3], [q4]] = await Promise.all([db.select({ n: count() }).from(workshops).where(eq(workshops.status, 'pending')), db.select({ n: count() }).from(products).where(eq(products.status, 'pending')), db.select({ n: count() }).from(subscriptions).where(eq(subscriptions.status, 'pending')), db.select({ n: count() }).from(reports).where(eq(reports.status, 'open'))]);
  const queue = ([[q1.n, 'cơ sở chờ gọi xác minh', '/quan-tri/co-so?loc=pending', 'store'], [q2.n, 'sản phẩm chờ duyệt và dịch', '/quan-tri/san-pham', 'box'], [q3.n, 'đăng ký gói chờ tiền', '/quan-tri/goi', 'pass'], [q4.n, 'báo cáo cần xem', '/quan-tri/bao-cao', 'warn']] as [number, string, string, string][]).filter(([n]) => n > 0);
  const now = new Date(), real = eq(workshops.demo, false);
  const [[u], [w], [p], [s], [o], [sub], rev, days] = await Promise.all([
    db.select({ n: count() }).from(users).where(eq(users.demo, false)), db.select({ n: count() }).from(workshops).where(and(real, eq(workshops.status, 'approved'))),
    db.select({ n: count(), own: count(passports.ownerId) }).from(passports).innerJoin(workshops, and(eq(workshops.id, passports.workshopId), real)),
    db.select({ n: count() }).from(scans).innerJoin(workshops, and(eq(workshops.id, scans.workshopId), real)).where(gte(scans.createdAt, daysAgo(30))),
    db.select({ n: count() }).from(orders).innerJoin(workshops, and(eq(workshops.id, orders.workshopId), real)),
    db.select({ n: sql<number>`count(distinct ${subscriptions.workshopId})::int`, t: sql<number>`coalesce(sum(${subscriptions.amount}), 0)::bigint` }).from(subscriptions).innerJoin(workshops, and(eq(workshops.id, subscriptions.workshopId), real)).where(and(eq(subscriptions.status, 'active'), gt(subscriptions.endsAt, now))),
    revenue(null, daysAgo(30)), scansByDay(30)]);
  const F = ({ v, t }: { v: string; t: string }) => <div className="fig"><b>{v}</b><span>{t}</span></div>;
  return <main className="page wide"><Bar title="Quản trị"><Link className="btn alt sm" href="/kham-pha">Thoát</Link></Bar><div className="stack l"><section className="stack"><h2>Cần xử lý</h2>{queue.length ? <div className="list">{queue.map(([n, t, h, i]) => <Link key={h} href={h}><span style={{ color: 'var(--cham)' }}><Icon n={i} /></span><span className="grow"><b>{n}</b> {t}</span><Icon n="next" s={20} /></Link>)}</div> : <p className="card">Không còn việc nào đang chờ.</p>}</section>
    <div className="list"><a href="/quan-tri/so-tay"><span style={{ color: 'var(--cham)' }}><Icon n="order" /></span><span className="grow"><b className="b">Sổ tay vận hành</b><span className="small muted" style={{ display: 'block' }}>PDF, đọc trước khi bắt đầu</span></span><Icon n="next" s={20} /></a><Link href="/quan-tri/danh-ba"><span style={{ color: 'var(--cham)' }}><Icon n="grid" /></span><span className="grow">Danh bạ trang</span><Icon n="next" s={20} /></Link></div>
    <div className="figs"><F v={num(w.n)} t="cơ sở hoạt động" /><F v={num(sub.n)} t="cơ sở trả phí" /><F v={num(p.n)} t="hộ chiếu đã cấp" /><F v={num(p.own)} t="hộ chiếu có chủ" /><F v={num(s.n)} t="lượt quét 30 ngày" /><F v={num(u.n)} t="tài khoản" /><F v={num(o.n)} t="đơn hàng" /><F v={money(Number(sub.t))} t="tiền gói đang hiệu lực" /></div>
    <p className="small muted">Các số trên không tính dữ liệu mẫu. Hai mục dưới đây có tính.</p><div className="card stack s"><h3>Lượt quét mỗi ngày</h3><Bars data={days} label="Lượt quét mỗi ngày" /></div><div className="card"><p>Hoa hồng 30 ngày: <b>{money(rev.fee)}</b> từ {num(rev.n)} đơn hoàn tất, tiền hàng {money(rev.total)}.</p></div></div></main>;
}
