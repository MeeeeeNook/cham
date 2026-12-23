import Link from 'next/link';
import { notFound } from 'next/navigation';
import { and, asc, eq, inArray, isNull } from 'drizzle-orm';
import { cancelOrder, confirmOrder, finishOrder, markPaid, shipOrder } from '@/actions/workshop';
import { ActButton, Copy, Field, Form, Sheet, Submit } from '@/components/client';
import { OrderSteps } from '@/components/order';
import { Bar, Kv } from '@/components/ui';
import { db, orders, passports } from '@/db';
import { pageWorkshop } from '@/lib/auth';
import { money, when } from '@/lib/format';
import { showCode } from '@/lib/passport';
export const metadata = { title: 'Đơn hàng' };
export default async function Page({ params }: { params: Promise<{ slug: string; code: string }> }) {
  const { slug, code } = await params, { workshop: w } = await pageWorkshop(slug);
  const o = await db.query.orders.findFirst({ where: and(eq(orders.code, code), eq(orders.workshopId, w.id)), with: { items: { with: { passports: { columns: { code: true, serial: true } } } } } });
  if (!o) notFound();
  const pids = o.items.flatMap((i) => i.productId ?? []), h = { w: slug, id: o.id }, unpaid = o.payment === 'bank' && !o.paidAt;
  const free = o.status === 'confirmed' && pids.length ? await db.select({ id: passports.id, code: passports.code, serial: passports.serial, productId: passports.productId }).from(passports).where(and(eq(passports.workshopId, w.id), inArray(passports.productId, pids), eq(passports.status, 'active'), isNull(passports.ownerId), isNull(passports.orderItemId))).orderBy(asc(passports.serial)).limit(500) : [];
  return <main className="page"><Bar title={`Đơn ${o.code}`} back={`/xuong/${slug}/don`} /><div className="stack l">
    {unpaid && o.status !== 'cancelled' && <div className="card stack"><h2>Chờ chuyển khoản {money(o.total)}</h2><p>Kiểm tra tài khoản ngân hàng, nội dung chuyển khoản là <b>{o.code}</b>.</p><ActButton action={markPaid} hidden={h} className="btn alt">Đã nhận được tiền</ActButton></div>}
    {o.status === 'pending' && <div className="stack"><ActButton action={confirmOrder} hidden={h}>Nhận đơn</ActButton><p className="small muted" style={{ textAlign: 'center' }}>Gọi cho khách để báo phí giao trước khi nhận.</p></div>}
    {o.status === 'confirmed' && <section className="card"><Form action={shipOrder} hidden={h} className="stack"><h2>Gửi hàng</h2>
      {o.items.map((i) => { const list = free.filter((p) => p.productId === i.productId); return <fieldset key={i.id} style={{ border: 0, padding: 0, margin: 0 }} className="stack s"><legend className="legend">{i.name} x{i.qty}</legend>{list.length ? Array.from({ length: Math.min(i.qty, 20) }, (_, k) => <select key={k} name={`pp_${i.id}`} className="in" aria-label={`Hộ chiếu cho chiếc thứ ${k + 1}`} defaultValue={list[k]?.id ?? ''}><option value="">Không kèm hộ chiếu</option>{list.map((p) => <option key={p.id} value={p.id}>Số {p.serial}, {showCode(p.code)}</option>)}</select>) : <p className="small muted">Chưa có hộ chiếu nào còn trống cho sản phẩm này. <Link className="link" href={`/xuong/${slug}/ho-chieu/cap?sp=${i.productId}`}>Cấp hộ chiếu</Link></p>}</fieldset>; })}
      <p className="small muted">Chọn đúng số trên tem của món bạn gửi. Khách bấm đã nhận hàng thì hộ chiếu tự sang tên họ.</p><div className="two"><Field label="Đơn vị giao" name="carrier" placeholder="Tự giao, GHTK…" /><Field label="Mã vận đơn" name="tracking" /></div><Submit>Đã gửi hàng</Submit></Form></section>}
    {o.status === 'shipping' && <Sheet title="Khách đã nhận hàng?" trigger="Xác nhận đã giao xong" className="btn full"><p>Khách thường tự bấm. Bạn chỉ nên xác nhận khi chắc chắn hàng đã tới{o.payment === 'cod' ? ' và đã thu tiền' : ''}.</p><ActButton action={finishOrder} hidden={h}>Đã giao xong</ActButton></Sheet>}
    <OrderSteps o={o} />
    <section className="card stack"><Kv rows={[['Người nhận', o.receiver], ['Điện thoại', <a key="t" className="link" href={`tel:${o.phone}`}>{o.phone}</a>], ['Địa chỉ', `${o.address}, ${o.province}`], ['Lời nhắn', o.note], ['Trả tiền', `${o.payment === 'cod' ? 'Khi nhận hàng' : 'Chuyển khoản'}${o.paidAt ? ', đã nhận' : ''}`], ['Đặt lúc', when(o.createdAt)]]} /><div className="btns"><a className="btn alt" href={`tel:${o.phone}`}>Gọi khách</a><Copy text={`${o.receiver}\n${o.phone}\n${o.address}, ${o.province}`} className="btn alt">Chép địa chỉ</Copy></div></section>
    <section className="stack"><h2>Sản phẩm</h2><div className="card"><Kv rows={[...o.items.map((i): [string, React.ReactNode] => [`${i.qty} x ${money(i.price)}`, <span key={i.id}>{i.name}{i.passports.map((p) => <Link key={p.code} className="link small" style={{ display: 'block' }} href={`/xuong/${slug}/ho-chieu/${p.code}`}>Số {p.serial}, {showCode(p.code)}</Link>)}</span>]), ['Tổng', <b key="t">{money(o.total)}</b>], ['Hoa hồng 8%', money(o.commission)], ['Bạn nhận', <b key="r">{money(o.total - o.commission)}</b>]]} /></div></section>
    {['pending', 'confirmed', 'shipping'].includes(o.status) && <Sheet title={o.status === 'shipping' ? 'Giao không thành công?' : 'Hủy đơn này?'} trigger={o.status === 'shipping' ? 'Giao không thành công' : 'Hủy đơn'} className="btn bad full"><p>Số lượng sẽ được cộng lại vào kho.{o.paidAt ? ' Khách đã chuyển tiền, bạn cần tự hoàn lại.' : ''}</p><Form action={cancelOrder} hidden={h}><Field label="Lý do, khách sẽ đọc được" name="reason" /><Submit className="btn bad full">Hủy đơn</Submit></Form></Sheet>}
  </div></main>;
}
