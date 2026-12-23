import Link from 'next/link';
import { and, count, desc, eq, gte, inArray } from 'drizzle-orm';
import { Icon } from '@/components/icon';
import { Bar, Bars, statusKind } from '@/components/ui';
import { batches, db, orders, products, scans } from '@/db';
import { pageWorkshop } from '@/lib/auth';
import { ago, money, num, ORDER_STATUS } from '@/lib/format';
import { planOf } from '@/lib/passport';
import { daysAgo, revenue, scansByDay } from '@/lib/stats';
export const metadata = { title: 'Tổng quan' };
export default async function Page({ params }: { params: Promise<{ slug: string }> }) {
  const { workshop: w } = await pageWorkshop((await params).slug), b = `/xuong/${w.slug}`;
  const [[bt], plan, [pr], days, rev, [sc], open] = await Promise.all([
    db.select({ n: count() }).from(batches).where(eq(batches.workshopId, w.id)),
    planOf(w.id), db.select({ n: count() }).from(products).where(eq(products.workshopId, w.id)), scansByDay(30, eq(scans.workshopId, w.id)), revenue(w.id, daysAgo(30)),
    db.select({ n: count() }).from(scans).where(and(eq(scans.workshopId, w.id), gte(scans.createdAt, daysAgo(30)))),
    db.query.orders.findMany({ where: and(eq(orders.workshopId, w.id), inArray(orders.status, ['pending', 'confirmed'])), orderBy: desc(orders.createdAt), limit: 5 }),
  ]);
  const todo: [boolean, string, string][] = [[pr.n > 0, 'Thêm sản phẩm đầu tiên', `${b}/san-pham/moi`], [bt.n > 0, 'Cấp hộ chiếu và in tem', `${b}/ho-chieu/cap`], [!!w.bankAccount, 'Thêm tài khoản nhận tiền', `${b}/ho-so`]];
  return <main className="page wide"><Bar title={w.name}><Link className="btn alt sm" href="/kham-pha">Chế độ mua</Link></Bar><div className="stack l">
    {w.status === 'pending' && <p className="msg warn"><b>Hồ sơ đang chờ duyệt</b>Trong lúc chờ, bạn cứ nhập sản phẩm. Cấp hộ chiếu và bán hàng sẽ mở sau khi duyệt.</p>}
    {w.status === 'rejected' && <Link href={`${b}/ho-so`} className="msg err"><b>Hồ sơ cần sửa</b>{w.reviewNote} Bấm để sửa và gửi lại.</Link>}
    {w.status === 'suspended' && <p className="msg err"><b>Cơ sở đang bị tạm khóa</b>{w.reviewNote}</p>}
    {todo.some(([d]) => !d) && <section className="stack"><h2>Việc cần làm</h2><div className="list">{todo.filter(([d]) => !d).map(([, t, h]) => <Link key={h} href={h}><span className="grow b">{t}</span><Icon n="next" s={20} /></Link>)}</div></section>}
    {open.length > 0 && <section className="stack"><h2>Đơn cần xử lý</h2><div className="list">{open.map((o) => <Link key={o.id} href={`${b}/don/${o.code}`}><span className="grow"><b className="b">{o.receiver}</b><span className="small muted" style={{ display: 'block' }}>{money(o.total)}, {ago(o.createdAt)}</span></span><span className={`tag ${statusKind(o.status)}`}>{ORDER_STATUS[o.status]}</span></Link>)}</div></section>}
    <section className="stack"><h2>30 ngày qua</h2><div className="figs"><div className="fig"><b>{num(sc.n)}</b><span>lượt quét tem</span></div><div className="fig"><b>{num(rev.n)}</b><span>đơn hoàn tất</span></div><div className="fig" style={{ gridColumn: 'span 2' }}><b>{money(rev.total)}</b><span>tiền hàng, đã gồm {money(rev.fee)} hoa hồng</span></div></div>
      <div className="card stack s"><h3>Lượt quét mỗi ngày</h3><Bars data={days} label="Lượt quét mỗi ngày" /><Link className="link small" style={{ padding: '6px 0' }} href={`${b}/thong-ke`}>Xem theo nơi quét và sản phẩm</Link></div></section>
    <section className="stack"><h2>Gói {plan.name}</h2><Link href={`${b}/goi`} className="card stack"><div className="between"><span>Đã cấp {num(plan.used)}{plan.limit < 1e6 ? ` trên ${num(plan.limit)} hộ chiếu` : ' hộ chiếu'}</span><Icon n="next" s={20} /></div>{plan.limit < 1e6 && <div className="meter"><i style={{ width: `${Math.min(100, (plan.used / plan.limit) * 100)}%` }} /></div>}</Link></section>
  </div></main>;
}
