import Link from 'next/link';
import { desc, eq } from 'drizzle-orm';
import { readAll } from '@/actions/buyer';
import { ActButton } from '@/components/client';
import { Bar, Empty } from '@/components/ui';
import { db, notifications } from '@/db';
import { pageUser } from '@/lib/auth';
import { ago } from '@/lib/format';
export const metadata = { title: 'Thông báo' };
export default async function Page() {
  const u = await pageUser('/thong-bao');
  const ns = await db.select().from(notifications).where(eq(notifications.userId, u.id)).orderBy(desc(notifications.createdAt)).limit(60);
  return <main className="page"><Bar title="Thông báo" back="/tai-khoan">{ns.some((n) => !n.readAt) && <ActButton action={readAll} hidden={{}} className="btn alt sm">Đã đọc hết</ActButton>}</Bar>
    {ns.length ? <div className="list">{ns.map((n) => { const c = <span className="grow stack s"><span className="between"><b style={{ fontWeight: n.readAt ? 500 : 700 }}>{n.title}</b>{!n.readAt && <span style={{ width: 9, height: 9, borderRadius: 9, background: 'var(--son)', flex: 'none' }}><span className="sr">Chưa đọc</span></span>}</span>{n.body && <span className="small">{n.body}</span>}<span className="small muted">{ago(n.createdAt)}</span></span>; return n.href ? <Link key={n.id} href={n.href}>{c}</Link> : <div key={n.id}>{c}</div>; })}</div> : <Empty title="Chưa có thông báo" text="Đơn hàng, duyệt cơ sở và cảnh báo tem sẽ hiện ở đây." />}</main>;
}
