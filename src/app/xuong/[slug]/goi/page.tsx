import { and, desc, eq } from 'drizzle-orm';
import { buyPlan, dropPlan } from '@/actions/workshop';
import { ActButton, Copy, Sheet } from '@/components/client';
import { Bar, Kv, Qr } from '@/components/ui';
import { db, subscriptions } from '@/db';
import { pageWorkshop } from '@/lib/auth';
import { day, money, num, PLANS } from '@/lib/format';
import { planOf } from '@/lib/passport';
import { platform } from '@/lib/settings';
import { BANKS, vietqr } from '@/lib/vietqr';
export const metadata = { title: 'Gói' };
export default async function Page({ params }: { params: Promise<{ slug: string }> }) {
  const { workshop: w, isOwner } = await pageWorkshop((await params).slug);
  const [plan, [wait], p] = await Promise.all([planOf(w.id), db.select().from(subscriptions).where(and(eq(subscriptions.workshopId, w.id), eq(subscriptions.status, 'pending'))).orderBy(desc(subscriptions.createdAt)).limit(1), platform()]);
  return <main className="page"><Bar title="Gói và hạn mức" back={`/xuong/${w.slug}/them`} /><div className="stack l"><div className="card stack"><h2>Đang dùng: {plan.name}</h2><Kv rows={[['Đã cấp', `${num(plan.used)} hộ chiếu`], ['Còn lại', plan.limit < 1e6 ? num(plan.left) : 'Không giới hạn'], ['Hết hạn', plan.sub?.endsAt ? day(plan.sub.endsAt) : null]]} /></div>
    {wait ? <section className="card stack"><h2>Chờ thanh toán gói {PLANS[wait.plan].name}</h2>{p.bankBin && p.bankAccount ? <><p>Quét bằng ứng dụng ngân hàng. Gói bật sau khi CHẠM kiểm tra giao dịch.</p><div style={{ display: 'grid', justifyItems: 'center' }}><Qr text={vietqr(p.bankBin, p.bankAccount, wait.amount, wait.ref)} size={230} label="Mã VietQR" /></div><Kv rows={[['Ngân hàng', BANKS[p.bankBin]], ['Số tài khoản', p.bankAccount], ['Chủ tài khoản', p.bankHolder], ['Số tiền', money(wait.amount)], ['Nội dung', <span key="r" className="between">{wait.ref}<Copy text={wait.ref} /></span>]]} /></> : <p>CHẠM sẽ liên hệ qua số {w.phone} để hướng dẫn thanh toán {money(wait.amount)}. Nội dung chuyển khoản: <b>{wait.ref}</b></p>}{isOwner && <ActButton action={dropPlan} hidden={{ w: w.slug }} className="btn alt">Hủy đăng ký này</ActButton>}</section>
      : <section className="stack"><h2>{plan.sub ? 'Đổi hoặc gia hạn' : 'Chọn gói'}</h2>{Object.entries(PLANS).map(([k, x]) => <div key={k} className="card stack"><div className="between"><h3 style={{ fontSize: 19 }}>{x.name}</h3><b className="num">{money(x.price)} một năm</b></div><p className="muted">{x.who}</p><ul className="stack s">{x.has.map((h) => <li key={h}>{h}</li>)}</ul>{isOwner && w.status === 'approved' && (plan.sub ? <Sheet title={`Đăng ký ${x.name}?`} trigger={`Đăng ký ${x.name}`}><p>Khi gói mới bật, gói {plan.name} hiện tại dừng ngay và thời gian còn lại không được cộng dồn.</p><ActButton action={buyPlan} hidden={{ w: w.slug, plan: k }}>Tiếp tục</ActButton></Sheet> : <ActButton action={buyPlan} hidden={{ w: w.slug, plan: k }} className="btn alt">Đăng ký {x.name}</ActButton>)}</div>)}</section>}</div></main>;
}
