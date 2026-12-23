import Link from 'next/link';
import { desc, eq } from 'drizzle-orm';
import { Bar, Empty, statusKind } from '@/components/ui';
import { db, orders } from '@/db';
import { pageUser } from '@/lib/auth';
import { ago, money, ORDER_STATUS } from '@/lib/format';
import { one, type SP } from '@/lib/query';
export const metadata = { title: 'Đơn đã mua' };
export default async function Page({ searchParams }: { searchParams: SP }) {
  const u = await pageUser('/don');
  const os = await db.query.orders.findMany({ where: eq(orders.buyerId, u.id), orderBy: desc(orders.createdAt), limit: 100, with: { workshop: { columns: { name: true } }, items: true } });
  return <main className="page"><Bar title="Đơn đã mua" back="/tai-khoan" /><div className="stack">{one((await searchParams).moi) && <p className="msg ok" role="status">Đã đặt hàng. Mỗi cơ sở sẽ xác nhận đơn của mình.</p>}
    {os.length ? <div className="list">{os.map((o) => <Link key={o.id} href={`/don/${o.code}`}><span className="grow stack s"><span className="between"><b className="b">{o.workshop.name}</b><span className={`tag ${statusKind(o.status)}`}>{ORDER_STATUS[o.status]}</span></span><span className="small">{o.items.map((i) => `${i.name}${i.qty > 1 ? ` x${i.qty}` : ''}`).join(', ')}</span><span className="between small muted"><span>{ago(o.createdAt)}</span><span className="num">{money(o.total)}</span></span></span></Link>)}</div> : <Empty title="Chưa có đơn nào" craft="lua"><Link className="btn" href="/tim">Xem sản phẩm</Link></Empty>}</div></main>;
}
