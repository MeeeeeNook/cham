import { desc } from 'drizzle-orm';
import { Bar, Empty, Pager, statusKind } from '@/components/ui';
import { db, orders } from '@/db';
import { pageAdmin } from '@/lib/auth';
import { day, money, ORDER_STATUS } from '@/lib/format';
import { one, pageNo, type SP } from '@/lib/query';
import { daysAgo, revenue } from '@/lib/stats';
export const metadata = { title: 'Đơn hàng' };
const N = 40;
export default async function Page({ searchParams }: { searchParams: SP }) {
  await pageAdmin();
  const page = pageNo(one((await searchParams).trang));
  const [rows, r] = await Promise.all([db.query.orders.findMany({ orderBy: desc(orders.createdAt), limit: N + 1, offset: (page - 1) * N, with: { workshop: { columns: { name: true, demo: true } } } }), revenue(null, daysAgo(30))]);
  return <main className="page"><Bar title="Đơn hàng và hoa hồng" back="/quan-tri/them" /><div className="stack"><div className="figs"><div className="fig"><b>{money(r.fee)}</b><span>hoa hồng 30 ngày</span></div><div className="fig"><b>{r.n}</b><span>đơn hoàn tất</span></div></div><p className="small muted">Tiền hàng vào thẳng tài khoản cơ sở. Hoa hồng cần thu riêng từ cơ sở theo kỳ.</p>{rows.length ? <div className="list">{rows.slice(0, N).map((o) => <div key={o.id}><span className="grow"><b className="b">{o.code}</b><span className="small muted" style={{ display: 'block' }}>{o.workshop.name}{o.workshop.demo ? ' (mẫu)' : ''}, {day(o.createdAt)}</span><span className="small num">{money(o.total)}, hoa hồng {money(o.commission)}</span></span><span className={`tag ${statusKind(o.status)}`}>{ORDER_STATUS[o.status]}</span></div>)}</div> : <Empty title="Chưa có đơn nào" />}<Pager page={page} more={rows.length > N} href={(p) => `?trang=${p}`} /></div></main>;
}
