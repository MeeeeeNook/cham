import { desc, eq } from 'drizzle-orm';
import { readAll } from '@/actions/buyer';
import { ActButton } from '@/components/client';
import { pick } from '@/lib/fmt';
import { Bar, Empty } from '@/components/ui';
import { db, notifications } from '@/db';
import { pageUser } from '@/lib/auth';
import { getF, meta } from '@/lib/lang';

export const generateMetadata = meta('Thông báo', 'Notifications');
export default async function Page() {
  const { ago, lang, t } = await getF();
  const u = await pageUser('/thong-bao');
  const ns = await db.select().from(notifications).where(eq(notifications.userId, u.id)).orderBy(desc(notifications.createdAt)).limit(60);
  return <main className="page"><Bar title={t('Thông báo', 'Notifications')} back="/tai-khoan">{ns.some((n) => !n.readAt) && <ActButton action={readAll} hidden={{}} className="btn alt sm">{t('Đã đọc hết', 'Mark all read')}</ActButton>}</Bar>
    {ns.length ? <div className="list">{ns.map((n) => { const c = <span className="grow stack s"><span className="between"><b style={{ fontWeight: n.readAt ? 500 : 700 }}>{pick(n.title, lang)}</b>{!n.readAt && <span style={{ width: 9, height: 9, borderRadius: 9, background: 'var(--son)', flex: 'none' }}><span className="sr">{t('Chưa đọc', 'Unread')}</span></span>}</span>{n.body && <span className="small">{pick(n.body, lang)}</span>}<span className="small muted">{ago(n.createdAt)}</span></span>; return n.href ? <a key={n.id} href={`/thong-bao/${n.id}`}>{c}</a> : <div key={n.id}>{c}</div>; })}</div> : <Empty title={t('Chưa có thông báo', 'No notifications')} text={t('Trả lời từ xưởng, sang tên và cảnh báo tem sẽ hiện ở đây.', 'Replies from workshops, transfers and tag alerts will show here.')} />}</main>;
}
