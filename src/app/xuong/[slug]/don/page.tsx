import Link from 'next/link';
import { and, count, desc, eq } from 'drizzle-orm';
import { Bar, Empty, Pager, statusKind } from '@/components/ui';
import { db, orders, type OrderStatus } from '@/db';
import { pageWorkshop } from '@/lib/auth';
import { ago, money, ORDER_STATUS } from '@/lib/format';
import { one, pageNo, type SP } from '@/lib/query';
export const metadata = { title: 'Đơn hàng' };
const N = 30;
export default async function Page({ params, searchParams }: { params: Promise<{ slug: string }>; searchParams: SP }) {
  const { workshop: w } = await pageWorkshop((await params).slug), s = await searchParams, page = pageNo(one(s.trang)), st = one(s.loc) in ORDER_STATUS ? (one(s.loc) as OrderStatus) : null;
  const [rows, by] = await Promise.all([db.query.orders.findMany({ where: and(eq(orders.workshopId, w.id), st ? eq(orders.status, st) : undefined), orderBy: desc(orders.createdAt), limit: N + 1, offset: (page - 1) * N, with: { items: true } }), db.select({ s: orders.status, n: count() }).from(orders).where(eq(orders.workshopId, w.id)).groupBy(orders.status)]);
  const n = Object.fromEntries(by.map((x) => [x.s, x.n]));
  return <main className="page"><Bar title="Đơn hàng" /><div className="stack"><div className="chips"><Link className="chip" href="?" aria-current={!st ? 'true' : undefined}>Tất cả</Link>{Object.entries(ORDER_STATUS).map(([k, v]) => <Link key={k} className="chip" href={`?loc=${k}`} aria-current={st === k ? 'true' : undefined}>{v}{n[k] ? ` ${n[k]}` : ''}</Link>)}</div>
    {rows.length ? <div className="list">{rows.slice(0, N).map((o) => <Link key={o.id} href={`/xuong/${w.slug}/don/${o.code}`}><span className="grow stack s"><span className="between"><b className="b">{o.receiver}</b><span className={`tag ${statusKind(o.status)}`}>{ORDER_STATUS[o.status]}</span></span><span className="small">{o.items.map((i) => `${i.name}${i.qty > 1 ? ` x${i.qty}` : ''}`).join(', ')}</span><span className="between small muted"><span>{ago(o.createdAt)}</span><span className="num">{money(o.total)}</span></span></span></Link>)}</div> : <Empty title="Chưa có đơn nào ở đây" text="Đơn mới sẽ có thông báo." />}
    <Pager page={page} more={rows.length > N} href={(p) => `?${st ? `loc=${st}&` : ''}trang=${p}`} /></div></main>;
}
