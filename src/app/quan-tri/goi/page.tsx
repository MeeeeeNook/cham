import { desc, eq, ne } from 'drizzle-orm';
import { decidePlan } from '@/actions/admin';
import { ActButton, Sheet } from '@/components/client';
import { Bar, Empty, Kv } from '@/components/ui';
import { db, subscriptions } from '@/db';
import { pageAdmin } from '@/lib/auth';
import { day, money, PLANS, when } from '@/lib/format';
export const metadata = { title: 'Gói' };
export default async function Page() {
  await pageAdmin();
  const [wait, old] = await Promise.all([db.query.subscriptions.findMany({ where: eq(subscriptions.status, 'pending'), orderBy: subscriptions.createdAt, with: { workshop: true } }), db.query.subscriptions.findMany({ where: ne(subscriptions.status, 'pending'), orderBy: desc(subscriptions.createdAt), limit: 50, with: { workshop: true } })]);
  return <main className="page"><Bar title="Gói" /><div className="stack l"><section className="stack"><h2>Chờ xác nhận tiền</h2>{wait.length ? wait.map((s) => <div key={s.id} className="card stack"><h3>{s.workshop.name}</h3><Kv rows={[['Gói', PLANS[s.plan].name], ['Số tiền', money(s.amount)], ['Nội dung', <b key="r">{s.ref}</b>], ['Đăng ký', when(s.createdAt)], ['Điện thoại', <a key="t" className="link" href={`tel:${s.workshop.phone}`}>{s.workshop.phone}</a>]]} /><div className="btns"><Sheet title="Đã nhận đủ tiền?" trigger="Bật gói" className="btn"><p>Gói {PLANS[s.plan].name} chạy 12 tháng kể từ bây giờ. Gói cũ, nếu có, dừng ngay.</p><ActButton action={decidePlan} hidden={{ id: s.id, to: 'active' }}>Đã nhận {money(s.amount)}, bật gói</ActButton></Sheet><ActButton action={decidePlan} hidden={{ id: s.id, to: 'rejected' }} className="btn alt">Từ chối</ActButton></div></div>) : <Empty title="Không có gì chờ xử lý" />}</section>
    {old.length > 0 && <section className="stack"><h2>Đã xử lý</h2><div className="list">{old.map((s) => <div key={s.id}><span className="grow"><b className="b">{s.workshop.name}{s.workshop.demo ? ' (mẫu)' : ''}</b><span className="small muted" style={{ display: 'block' }}>{PLANS[s.plan].name}, {money(s.amount)}{s.endsAt ? `, tới ${day(s.endsAt)}` : ''}</span></span><span className={`tag ${s.status === 'active' ? (s.endsAt! > new Date() ? 'ok' : 'off') : 'bad'}`}>{s.status === 'active' ? (s.endsAt! > new Date() ? 'Đang chạy' : 'Hết hạn') : 'Từ chối'}</span></div>)}</div></section>}</div></main>;
}
