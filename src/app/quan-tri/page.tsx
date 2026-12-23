import Link from 'next/link';
import { and, count, eq, gt, gte, inArray, sql } from 'drizzle-orm';
import { Icon } from '@/components/icon';
import { ScanChart } from '@/components/scan-chart';
import { Bar } from '@/components/ui';
import { db, passports, scans, subscriptions, users, workshops } from '@/db';
import { pageAdmin } from '@/lib/auth';
import { ago, money, num } from '@/lib/format';
import { daysAgo, scansByDay, scanSummary, scanNotFlagged } from '@/lib/stats';
import { loadAdminQueue } from '@/lib/admin-queue';
export const metadata = { title: 'Quản trị' };
export default async function Page() {
  await pageAdmin();
  const now = new Date(), real = eq(workshops.demo, false);
  const queue = await loadAdminQueue();
  const shops = db.select({id:workshops.id}).from(workshops).where(real), realScan=inArray(scans.workshopId,shops), demoScan=inArray(scans.workshopId,db.select({id:workshops.id}).from(workshops).where(eq(workshops.demo,true)));
  const [[u], [w], [p], s, demo, [sub], days] = await Promise.all([
    db.select({ n: count() }).from(users).where(and(eq(users.demo, false),eq(users.guest,false))), db.select({ n: count() }).from(workshops).where(and(real, eq(workshops.status, 'approved'))),
    db.select({ n: count(), own: sql<number>`count(${passports.ownerId}) filter (where ${users.demo}=false and ${users.guest}=false)::int` }).from(passports).innerJoin(workshops, and(eq(workshops.id, passports.workshopId), real)).leftJoin(users,eq(users.id,passports.ownerId)),
    scanSummary(and(realScan,gte(scans.createdAt,daysAgo(30)))),
    scanSummary(and(demoScan,gte(scans.createdAt,daysAgo(30)))),
    db.select({ n: sql<number>`count(distinct ${subscriptions.workshopId})::int`, t: sql<number>`coalesce(sum(${subscriptions.amount}), 0)::bigint` }).from(subscriptions).innerJoin(workshops, and(eq(workshops.id, subscriptions.workshopId), real)).where(and(eq(subscriptions.status, 'active'), eq(subscriptions.gift, false), gt(subscriptions.endsAt, now))),
    scansByDay(30,and(realScan,scanNotFlagged))]);
  const F = ({ v, t }: { v: string; t: string }) => <div className="fig"><b>{v}</b><span>{t}</span></div>;
  return <main className="page wide"><Bar title="Quản trị"><Link className="btn alt sm" href="/">Về trang chủ</Link></Bar><div className="stack l"><section className="stack"><h2>Cần xử lý</h2>
      <p className="small muted">Số lượng theo từng nhóm, bấm vào để xem toàn bộ. Một hồ sơ có thể thuộc nhiều nhóm.</p>
      <div className="figs" aria-label="Các nhóm việc đang chờ">{queue.categories.map(c => <Link key={c.key} className="fig" href={c.href} data-queue={c.key}><b>{num(c.count)}</b><span>{c.what}</span><span className="link">Xem tất cả <Icon n="next" s={14} /></span></Link>)}</div>
      {!queue.categories.some(c => c.count) && <p className="card">Không còn việc nào đang chờ.</p>}
      {queue.timed.length > 0 && <><h3>Xem nhanh việc có mốc thời gian</h3><p className="small muted">{num(queue.timed.length)}/{num(queue.timedTotal)} việc, ưu tiên việc cũ nhất.</p><div className="list" data-queue-preview="dated">{queue.timed.map(j => <Link key={j.key} href={j.href}><span className="grow"><b className="b">{j.what}</b><span className="muted" style={{ display: 'block' }}>{j.name}</span></span><span className="small muted">{ago(j.at!)}</span><Icon n="next" s={20} /></Link>)}</div></>}
      {queue.undated.length > 0 && <><h3>Hồ sơ xưởng vừa sửa</h3><p className="small muted">Xem trước {num(queue.undated.length)}/{num(queue.categories.find(c => c.key === 'edits')?.count ?? 0)} hồ sơ. Chưa lưu thời điểm gửi sửa, nên không xếp theo tuổi hồ sơ.</p><div className="list" data-queue-preview="edits">{queue.undated.map(j => <Link key={j.key} href={j.href}><span className="grow"><b className="b">{j.what}</b><span className="muted" style={{ display: 'block' }}>{j.name}</span></span><Icon n="next" s={20} /></Link>)}</div></>}
    </section>
    <div className="list"><a href="/giai-thich-cham.pdf"><span style={{ color: 'var(--cham)' }}><Icon n="order" /></span><span className="grow"><b className="b">Giải thích toàn bộ web</b><span className="small muted" style={{ display: 'block' }}>PDF, đọc trước khi bắt đầu</span></span><Icon n="next" s={20} /></a><Link href="/quan-tri/danh-ba"><span style={{ color: 'var(--cham)' }}><Icon n="grid" /></span><span className="grow">Danh bạ trang</span><Icon n="next" s={20} /></Link></div>
    <div className="figs"><F v={num(w.n)} t="xưởng được duyệt (không gắn demo)" /><F v={num(sub.n)} t="xưởng có gói đang hiệu lực" /><F v={num(p.n)} t="hộ chiếu đã cấp" /><F v={num(p.own)} t="hộ chiếu có chủ không gắn demo/xem thử" /><F v={num(s.notFlagged)} t="lượt mở 30 ngày chưa đánh dấu thử nghiệm" /><F v={num(u.n)} t="tài khoản không gắn demo/xem thử" /><F v={money(Number(sub.t))} t="tiền gói đang hiệu lực" /></div>
    <p className="small muted">Số về xưởng, gói và hộ chiếu chỉ tính xưởng không gắn cờ minh họa. Đây là dữ liệu vận hành, không xác nhận khách hàng, đối tác hoặc doanh thu thật. Lượt mở chưa đánh dấu thử nghiệm vẫn có thể do tester hoặc bot.</p><section className="panel stack s" data-scan-admin><h2>Lượt mở hộ chiếu trong 30 ngày</h2><div className="figs"><F v={num(s.notFlagged)} t="Không đánh dấu thử nghiệm" /><F v={num(s.knownTest)} t="Thử nghiệm tại xưởng không gắn demo" /><F v={num(s.legacyContext)} t="Dữ liệu cũ chưa rõ bối cảnh" /><F v={num(demo.total)} t="Lượt mở xưởng minh họa" /></div><p className="small muted">Nguồn tại xưởng không gắn demo: {num(s.link)} QR / đường dẫn, {num(s.registered)} NFC đăng ký, {num(s.simulated)} NFC mô phỏng, {num(s.legacyNfc)} NFC cũ chưa phân loại. NFC đăng ký xác nhận dữ liệu số, không chứng minh chip vật lý đã được kiểm tra.</p><p className="small muted">Biểu đồ chỉ tính lượt mới chưa đánh dấu thử nghiệm ở xưởng không gắn demo. Không phải số người hay thiết bị duy nhất.</p><ScanChart data={days} /></section></div></main>;
}
