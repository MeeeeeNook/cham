import Link from 'next/link';
import { notFound } from 'next/navigation';
import { and, eq } from 'drizzle-orm';
import { cancelMine, received, review } from '@/actions/buyer';
import { Copy, Field, Form, Sheet, Submit } from '@/components/client';
import { OrderSteps } from '@/components/order';
import { Bar, Kv, Qr } from '@/components/ui';
import { db, orders } from '@/db';
import { pageUser } from '@/lib/auth';
import { money, when } from '@/lib/format';
import { showCode } from '@/lib/passport';
import { one, type SP } from '@/lib/query';
import { BANKS, vietqr } from '@/lib/vietqr';
export const metadata = { title: 'Chi tiết đơn' };
export default async function Page({ params, searchParams }: { params: Promise<{ code: string }>; searchParams: SP }) {
  const { code } = await params, u = await pageUser(`/don/${code}`);
  const o = await db.query.orders.findFirst({ where: and(eq(orders.code, code), eq(orders.buyerId, u.id)), with: { workshop: true, items: { with: { passports: { columns: { code: true } } } }, reviews: true } });
  if (!o) notFound();
  const w = o.workshop, pay = o.payment === 'bank' && !o.paidAt && o.status !== 'cancelled' && w.bankBin && w.bankAccount;
  return <main className="page"><Bar title={`Đơn ${o.code}`} back="/don" /><div className="stack l">
    {one((await searchParams).moi) && <p className="msg ok" role="status">Đã đặt hàng. {w.name} sẽ xác nhận sớm.</p>}
    <OrderSteps o={o} />
    {pay && <section className="card stack" style={{ justifyItems: 'center', textAlign: 'center' }}><h2>Chuyển khoản cho cơ sở</h2><p>Quét bằng ứng dụng ngân hàng. Số tiền và nội dung đã điền sẵn.</p><Qr text={vietqr(w.bankBin!, w.bankAccount!, o.total, o.code)} size={230} label="Mã VietQR" /><div style={{ textAlign: 'left', width: '100%' }}><Kv rows={[['Ngân hàng', BANKS[w.bankBin!]], ['Số tài khoản', <span key="a" className="between">{w.bankAccount}<Copy text={w.bankAccount!} /></span>], ['Chủ tài khoản', w.bankHolder], ['Số tiền', money(o.total)], ['Nội dung', <span key="c" className="between">{o.code}<Copy text={o.code} /></span>]]} /></div><p className="small muted">Cơ sở kiểm tra tài khoản rồi đánh dấu đã nhận tiền.</p></section>}
    {o.status === 'shipping' && <section className="card stack"><h2>Hàng đã đến tay bạn chưa?</h2><p>Bấm khi đã nhận và kiểm tra hàng. Hộ chiếu của món đồ sẽ vào tủ đồ của bạn.</p><Form action={received} hidden={{ id: o.id }}><Submit>Tôi đã nhận hàng</Submit></Form></section>}
    <section className="stack"><h2>Sản phẩm</h2><div className="list">{o.items.map((i) => { const r = o.reviews.find((x) => x.productId === i.productId); return <div key={i.id} style={{ display: 'grid' }} className="stack s"><div className="between"><b className="b">{i.productId ? <Link href={`/san-pham/${i.productId}`}>{i.name}</Link> : i.name}</b><span className="num nowrap">{i.qty} x {money(i.price)}</span></div>{i.passports.map((p) => <Link key={p.code} className="link small" href={`/p/${p.code}`}>Hộ chiếu {showCode(p.code)}</Link>)}
      {o.status === 'done' && i.productId && <Sheet title={i.name} trigger={r ? 'Sửa đánh giá' : 'Đánh giá'} className="btn alt sm"><Form action={review} hidden={{ id: o.id, product: i.productId }}><fieldset style={{ border: 0, padding: 0, margin: 0 }}><legend className="legend">Bạn thấy thế nào?</legend><div className="rate">{[5, 4, 3, 2, 1].map((n) => <span key={n} style={{ display: 'contents' }}><input className="sr" type="radio" id={`r${i.id}${n}`} name="rating" value={n} defaultChecked={r?.rating === n} /><label htmlFor={`r${i.id}${n}`} aria-label={`${n} sao`}>★</label></span>)}</div></fieldset><Field label="Nhận xét" name="body" area optional voice defaultValue={r?.body} maxLength={800} /><Submit>Gửi đánh giá</Submit></Form></Sheet>}</div>; })}</div></section>
    <section className="card"><Kv rows={[['Tổng tiền', <b key="t" className="num">{money(o.total)}</b>], ['Trả tiền', `${o.payment === 'cod' ? 'Khi nhận hàng' : 'Chuyển khoản'}${o.paidAt ? ', đã nhận' : ''}`], ['Người nhận', `${o.receiver}, ${o.phone}`], ['Địa chỉ', `${o.address}, ${o.province}`], ['Lời nhắn', o.note], ['Đặt lúc', when(o.createdAt)], ['Cơ sở', <Link key="w" className="link" href={`/co-so/${w.slug}`}>{w.name}</Link>]]} /></section>
    <div className="btns"><a className="btn alt" href={`tel:${w.phone}`}>Gọi cơ sở</a>{o.status === 'pending' && <Sheet title="Hủy đơn này?" trigger="Hủy đơn" className="btn bad"><Form action={cancelMine} hidden={{ id: o.id }}><Field label="Lý do" name="reason" optional /><Submit className="btn bad full">Hủy đơn</Submit></Form></Sheet>}</div>
  </div></main>;
}
