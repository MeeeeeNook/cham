import Link from 'next/link';
import { notFound } from 'next/navigation';
import { and, eq } from 'drizzle-orm';
import { cancelMine, received, review } from '@/actions/buyer';
import { Copy, Field, Form, Sheet, Submit } from '@/components/client';
import { OrderSteps } from '@/components/order';
import { Bar, Kv, Qr } from '@/components/ui';
import { db, orders } from '@/db';
import { pageUser } from '@/lib/auth';

import { showCode } from '@/lib/passport';
import { one, type SP } from '@/lib/query';
import { BANKS, vietqr } from '@/lib/vietqr';
import { getF, meta } from '@/lib/lang';
export const generateMetadata = meta('Chi tiết đơn', 'Order details');
export default async function Page({ params, searchParams }: { params: Promise<{ code: string }>; searchParams: SP }) {
  const { c, money, t, when } = await getF();
  const { code } = await params, u = await pageUser(`/don/${code}`);
  const o = await db.query.orders.findFirst({ where: and(eq(orders.code, code), eq(orders.buyerId, u.id)), with: { workshop: true, items: { with: { product: { columns: { nameEn: true } }, passports: { columns: { code: true } } } }, reviews: true } });
  if (!o) notFound();
  const w = o.workshop, pay = o.payment === 'bank' && !o.paidAt && o.status !== 'cancelled' && w.bankBin && w.bankAccount;
  return <main className="page"><Bar title={t(`Đơn ${o.code}`, `Order ${o.code}`)} back="/don" /><div className="stack l">
    {one((await searchParams).moi) && <p className="msg ok" role="status">{t(`Đã đặt hàng. ${w.name} sẽ xác nhận sớm.`, `Order placed. ${w.name} will confirm soon.`)}</p>}
    <OrderSteps o={o} />
    {pay && <section className="card stack" style={{ justifyItems: 'center', textAlign: 'center' }}><h2>{t('Chuyển khoản cho cơ sở', 'Pay the workshop')}</h2><p>{t('Quét bằng ứng dụng ngân hàng. Số tiền và nội dung đã điền sẵn.', 'Scan with a Vietnamese banking app. Amount and note are filled in.')}</p><Qr text={vietqr(w.bankBin!, w.bankAccount!, o.total, o.code)} size={230} label={t('Mã VietQR', 'VietQR code')} /><div style={{ textAlign: 'left', width: '100%' }}><Kv rows={[[t('Ngân hàng', 'Bank'), BANKS[w.bankBin!]], [t('Số tài khoản', 'Account number'), <span key="a" className="between">{w.bankAccount}<Copy text={w.bankAccount!} /></span>], [t('Chủ tài khoản', 'Account name'), w.bankHolder], [t('Số tiền', 'Amount'), money(o.total)], [t('Nội dung', 'Transfer note'), <span key="c" className="between">{o.code}<Copy text={o.code} /></span>]]} /></div><p className="small muted">{t('Cơ sở kiểm tra tài khoản rồi đánh dấu đã nhận tiền.', 'The workshop checks its account, then marks the payment as received.')}</p></section>}
    {o.status === 'shipping' && <section className="card stack"><h2>{t('Hàng đã đến tay bạn chưa?', 'Has it arrived?')}</h2><p>{t('Bấm khi đã nhận và kiểm tra hàng. Hộ chiếu của món đồ sẽ vào tủ đồ của bạn.', 'Confirm once you have received and checked it. The passport will move to your collection.')}</p><Form action={received} hidden={{ id: o.id }}><Submit>{t('Tôi đã nhận hàng', 'I have received it')}</Submit></Form></section>}
    <section className="stack"><h2>{t('Sản phẩm', 'Products')}</h2><div className="list">{o.items.map((i) => { const r = o.reviews.find((x) => x.productId === i.productId); return <div key={i.id} style={{ display: 'grid' }} className="stack s"><div className="between"><b className="b">{i.productId ? <Link href={`/san-pham/${i.productId}`}>{c(i.name, i.product?.nameEn)}</Link> : i.name}</b><span className="num nowrap">{i.qty} x {money(i.price)}</span></div>{i.passports.map((p) => <Link key={p.code} className="link small" href={`/p/${p.code}`}>{t('Hộ chiếu', 'Passport')} {showCode(p.code)}</Link>)}
      {o.status === 'done' && i.productId && <Sheet title={i.name} trigger={r ? t('Sửa đánh giá', 'Edit review') : t('Đánh giá', 'Reviews')} className="btn alt sm"><Form action={review} hidden={{ id: o.id, product: i.productId }}><fieldset style={{ border: 0, padding: 0, margin: 0 }}><legend className="legend">{t('Bạn thấy thế nào?', 'How was it?')}</legend><div className="rate">{[5, 4, 3, 2, 1].map((n) => <span key={n} style={{ display: 'contents' }}><input className="sr" type="radio" id={`r${i.id}${n}`} name="rating" value={n} defaultChecked={r?.rating === n} /><label htmlFor={`r${i.id}${n}`} aria-label={`${n} sao`}>★</label></span>)}</div></fieldset><Field label={t('Nhận xét', 'Your review')} name="body" area optional voice defaultValue={r?.body} maxLength={800} /><Submit>{t('Gửi đánh giá', 'Send review')}</Submit></Form></Sheet>}</div>; })}</div></section>
    <section className="card"><Kv rows={[[t('Tổng tiền', 'Total'), <b key="t" className="num">{money(o.total)}</b>], [t('Trả tiền', 'Payment'), `${o.payment === 'cod' ? t('Khi nhận hàng', 'Cash on delivery') : t('Chuyển khoản', 'Bank transfer')}${o.paidAt ? t(', đã nhận', ', received') : ''}`], [t('Người nhận', 'Recipient'), `${o.receiver}, ${o.phone}`], [t('Địa chỉ', 'Address'), `${o.address}, ${o.province}`], [t('Lời nhắn', 'Message'), o.note], [t('Đặt lúc', 'Ordered'), when(o.createdAt)], [t('Cơ sở', 'Workshop'), <Link key="w" className="link" href={`/co-so/${w.slug}`}>{w.name}</Link>]]} /></section>
    <div className="btns"><a className="btn alt" href={`tel:${w.phone}`}>{t('Gọi cơ sở', 'Call the workshop')}</a>{o.status === 'pending' && <Sheet title={t('Hủy đơn này?', 'Cancel this order?')} trigger={t('Hủy đơn', 'Cancel order')} className="btn bad"><Form action={cancelMine} hidden={{ id: o.id }}><Field label={t('Lý do', 'Reason')} name="reason" optional /><Submit className="btn bad full">{t('Hủy đơn', 'Cancel order')}</Submit></Form></Sheet>}</div>
  </div></main>;
}
