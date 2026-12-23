import { getF, metaT } from '@/lib/lang';
import { and, desc, eq } from 'drizzle-orm';
import { buyPlan, dropPlan } from '@/actions/workshop';
import { ActButton, Copy, Sheet } from '@/components/client';
import { Bar, Kv, Qr } from '@/components/ui';
import { db, subscriptions } from '@/db';
import { pageWorkshop } from '@/lib/auth';
import { PLANS } from '@/lib/format';
import { planOf } from '@/lib/passport';
import { platform } from '@/lib/settings';
import { BANKS, vietqr } from '@/lib/vietqr';
export const generateMetadata = metaT('Gói');
export default async function Page({ params }: { params: Promise<{ slug: string }> }) {
  const { T, num, day, money } = await getF();
  const { workshop: w, isOwner } = await pageWorkshop((await params).slug);
  const [plan, [wait], p] = await Promise.all([planOf(w.id), db.select().from(subscriptions).where(and(eq(subscriptions.workshopId, w.id), eq(subscriptions.status, 'pending'))).orderBy(desc(subscriptions.createdAt)).limit(1), platform()]);
  return <main className="page"><Bar title={T("Gói và hạn mức")} back={`/xuong/${w.slug}/them`} /><div className="stack l"><div className="card stack"><h2>{T("Đang dùng: {0}", plan.name)}</h2><Kv rows={[[T("Đã cấp"), T("{0} hộ chiếu", num(plan.used))], [T("Còn lại"), plan.limit < 1e6 ? num(plan.left) : T("Không giới hạn")], [T("Hết hạn"), plan.sub?.endsAt ? day(plan.sub.endsAt) : null]]} /></div>
    {wait ? <section className="card stack"><h2>{T("Chờ thanh toán gói {0}", PLANS[wait.plan].name)}</h2>{p.bankBin && p.bankAccount ? <><p>{T("Quét bằng ứng dụng ngân hàng. Gói bật sau khi CHẠM kiểm tra giao dịch.")}</p><div style={{ display: 'grid', justifyItems: 'center' }}><Qr text={vietqr(p.bankBin, p.bankAccount, wait.amount, wait.ref)} size={230} label={T("Mã VietQR")} /></div><Kv rows={[[T("Ngân hàng"), BANKS[p.bankBin]], [T("Số tài khoản"), p.bankAccount], [T("Chủ tài khoản"), p.bankHolder], [T("Số tiền"), money(wait.amount)], [T("Nội dung"), <span key="r" className="between">{wait.ref}<Copy text={wait.ref} /></span>]]} /></> : <p>{T("CHẠM sẽ gọi số {0} để gửi số tài khoản nhận {1}. Chưa cần chuyển tiền bây giờ. Khi chuyển, ghi nội dung:", w.phone, money(wait.amount))}{' '}<b>{wait.ref}</b></p>}{isOwner && <ActButton action={dropPlan} hidden={{ w: w.slug }} className="btn alt" sure={T("Nếu đã chuyển tiền thì đừng hủy, gọi CHẠM để được bật gói. Chưa chuyển thì cứ hủy, lúc nào cũng đăng ký lại được.")}>{T("Hủy đăng ký này")}</ActButton>}</section>
      : <section className="stack"><h2>{plan.sub ? T("Đổi hoặc gia hạn") : T("Chọn gói")}</h2>{Object.entries(PLANS).map(([k, x]) => <div key={k} className="card stack"><div className="between"><h3 style={{ fontSize: 19 }}>{x.name}</h3><b className="num">{T("{0} một năm", money(x.price))}</b></div><p className="muted">{T(x.who)}</p><ul className="stack s">{x.has.map((h) => <li key={h}>{T(h)}</li>)}</ul>{isOwner && w.status === 'approved' && (plan.sub ? <Sheet title={T("Đăng ký {0}?", x.name)} trigger={T("Đăng ký {0}", x.name)}><p>{T("Khi gói mới bật, gói {0} hiện tại dừng ngay và thời gian còn lại không được cộng dồn.", plan.name)}</p><ActButton action={buyPlan} hidden={{ w: w.slug, plan: k }}>{T("Tiếp tục")}</ActButton></Sheet> : <ActButton action={buyPlan} hidden={{ w: w.slug, plan: k }} className="btn alt">{T("Đăng ký {0}", x.name)}</ActButton>)}</div>)}</section>}</div></main>;
}
