import Link from 'next/link';
import { and, count, desc, eq, gte, inArray, ne } from 'drizzle-orm';
import { Icon } from '@/components/icon';
import { Bar, Bars, statusKind } from '@/components/ui';
import { artisans, batches, db, orders, products, scans } from '@/db';
import { pageWorkshop } from '@/lib/auth';
import { ago, money, num, ORDER_STATUS } from '@/lib/format';
import { planOf } from '@/lib/passport';
import { daysAgo, revenue, scansByDay } from '@/lib/stats';
export const metadata = { title: 'Tổng quan' };
export default async function Page({ params }: { params: Promise<{ slug: string }> }) {
  const { workshop: w } = await pageWorkshop((await params).slug), b = `/xuong/${w.slug}`;
  const [[bt], [ar], [sent], [live], plan, days, rev, [sc], open] = await Promise.all([
    db.select({ n: count() }).from(batches).where(eq(batches.workshopId, w.id)),
    db.select({ n: count() }).from(artisans).where(eq(artisans.workshopId, w.id)),
    db.select({ n: count() }).from(products).where(and(eq(products.workshopId, w.id), ne(products.status, 'draft'))),
    db.select({ n: count() }).from(products).where(and(eq(products.workshopId, w.id), inArray(products.status, ['active', 'archived']))),
    planOf(w.id), scansByDay(30, eq(scans.workshopId, w.id)), revenue(w.id, daysAgo(30)),
    db.select({ n: count() }).from(scans).where(and(eq(scans.workshopId, w.id), gte(scans.createdAt, daysAgo(30)))),
    db.query.orders.findMany({ where: and(eq(orders.workshopId, w.id), inArray(orders.status, ['pending', 'confirmed'])), orderBy: desc(orders.createdAt), limit: 5 }),
  ]);
  const todo: [boolean, string, string | null][] = [[true, 'Gửi hồ sơ cơ sở', null], [w.status === 'approved', 'CHẠM gọi xác minh và duyệt', null], [ar.n > 0, 'Thêm người làm nghề', `${b}/nghe-nhan/moi`], [sent.n > 0, 'Gửi sản phẩm đầu tiên', `${b}/san-pham/moi`], [live.n > 0, 'CHẠM duyệt và làm bản tiếng Anh', null], [bt.n > 0, 'Cấp hộ chiếu, in tem', `${b}/ho-chieu/cap`], [!!w.bankAccount, 'Thêm tài khoản nhận tiền', `${b}/ho-so`]];
  const done = todo.filter(([d]) => d).length, next = todo.find(([d]) => !d);
  return <main className="page wide"><Bar title={w.name}><Link className="btn alt sm" href="/kham-pha">Chế độ mua</Link></Bar><div className="stack l">
    {w.status === 'pending' && <p className="msg warn"><b>Hồ sơ đang chờ duyệt</b>Trong lúc chờ, bạn cứ nhập sản phẩm. Cấp hộ chiếu và bán hàng sẽ mở sau khi duyệt.</p>}
    {w.status === 'rejected' && <Link href={`${b}/ho-so`} className="msg err"><b>Hồ sơ cần sửa</b>{w.reviewNote} Bấm để sửa và gửi lại.</Link>}
    {w.status === 'suspended' && <p className="msg err"><b>Cơ sở đang bị tạm khóa</b>{w.reviewNote}</p>}
    {next && <section className="stack todo"><div className="between"><h2>Các bước để bán hàng</h2><span className="small muted num">{done} trên {todo.length}</span></div><div className="meter"><i style={{ width: `${(done / todo.length) * 100}%` }} /></div>
      <div className="list">{todo.map(([d, t, h], i) => { const c = <><span className={`tick ${d ? '' : 'off'}`}>{d ? <Icon n="check" s={17} /> : i + 1}</span><span className={`grow ${d ? 'done' : t === next[1] ? 'b' : ''}`}>{t}</span>{!d && h && <Icon n="next" s={20} />}</>; return !d && h ? <Link key={t} href={h}>{c}</Link> : <div key={t}>{c}</div>; })}</div></section>}
    {open.length > 0 && <section className="stack"><h2>Đơn cần xử lý</h2><div className="list">{open.map((o) => <Link key={o.id} href={`${b}/don/${o.code}`}><span className="grow"><b className="b">{o.receiver}</b><span className="small muted" style={{ display: 'block' }}>{money(o.total)}, {ago(o.createdAt)}</span></span><span className={`tag ${statusKind(o.status)}`}>{ORDER_STATUS[o.status]}</span></Link>)}</div></section>}
    <section className="stack"><h2>30 ngày qua</h2><div className="figs"><div className="fig"><b>{num(sc.n)}</b><span>lượt quét tem</span></div><div className="fig"><b>{num(rev.n)}</b><span>đơn hoàn tất</span></div><div className="fig" style={{ gridColumn: 'span 2' }}><b>{money(rev.total)}</b><span>tiền hàng, đã gồm {money(rev.fee)} hoa hồng</span></div></div>
      <div className="card stack s"><h3>Lượt quét mỗi ngày</h3><Bars data={days} label="Lượt quét mỗi ngày" /><Link className="link small" style={{ padding: '6px 0' }} href={`${b}/thong-ke`}>Xem theo nơi quét và sản phẩm</Link></div></section>
    <section className="stack"><h2>Gói {plan.name}</h2><Link href={`${b}/goi`} className="card stack"><div className="between"><span>Đã cấp {num(plan.used)}{plan.limit < 1e6 ? ` trên ${num(plan.limit)} hộ chiếu` : ' hộ chiếu'}</span><Icon n="next" s={20} /></div>{plan.limit < 1e6 && <div className="meter"><i style={{ width: `${Math.min(100, (plan.used / plan.limit) * 100)}%` }} /></div>}</Link></section>
  </div></main>;
}
