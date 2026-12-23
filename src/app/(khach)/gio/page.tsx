import Link from 'next/link';
import { asc, eq } from 'drizzle-orm';
import { checkout, setCart } from '@/actions/buyer';
import { ActButton, Field, Form, Select, Submit } from '@/components/client';
import { Bar, Empty, Thumb } from '@/components/ui';
import { cartItems, db } from '@/db';
import { pageUser } from '@/lib/auth';
import { money, PROVINCES } from '@/lib/format';
export const metadata = { title: 'Giỏ hàng' };
export default async function Page() {
  const u = await pageUser('/gio');
  const items = await db.query.cartItems.findMany({ where: eq(cartItems.userId, u.id), orderBy: asc(cartItems.createdAt), with: { product: { with: { workshop: true, images: { orderBy: (i, { asc }) => asc(i.position), limit: 1 } } } } });
  if (!items.length) return <main className="page"><Bar title="Giỏ hàng" back="/tim" /><Empty title="Giỏ hàng đang trống" craft="may"><Link className="btn" href="/tim">Xem sản phẩm</Link></Empty></main>;
  const groups = [...Map.groupBy(items, (i) => i.product.workshopId).values()];
  const total = items.reduce((a, i) => a + (i.product.price ?? 0) * i.qty, 0);
  const bank = groups.every((g) => g[0].product.workshop.bankAccount);
  return <main className="page"><Bar title="Giỏ hàng" back="/tim" /><div className="stack l">
    {groups.map((g) => <section key={g[0].product.workshopId} className="stack"><h2>{g[0].product.workshop.name}</h2><div className="list">{g.map(({ product: p, qty }) => { const bad = !p.forSale || p.status !== 'active' || p.stock < qty; return <div key={p.id} className="row top"><Thumb id={p.images[0]?.imageId} craft={p.craft} /><div className="grow stack s"><Link href={`/san-pham/${p.id}`} className="b">{p.name}</Link><span className="num">{money(p.price ?? 0)}</span>{bad && <span className="tag bad" style={{ justifySelf: 'start' }}>{p.stock ? `Chỉ còn ${p.stock}` : 'Hết hàng'}</span>}<div className="between"><span className="stepper"><ActButton action={setCart} hidden={{ id: p.id, qty: String(qty - 1) }} className="" label={qty === 1 ? 'Bỏ khỏi giỏ' : 'Bớt một'}>−</ActButton><output>{qty}</output><ActButton action={setCart} hidden={{ id: p.id, qty: String(qty + 1) }} className="" label="Thêm một">+</ActButton></span><ActButton action={setCart} hidden={{ id: p.id, qty: '0' }} className="btn alt sm">Bỏ</ActButton></div></div></div>; })}</div></section>)}
    <Form action={checkout} hidden={{ total: String(total) }} className="stack l">
      <section className="stack"><h2>Giao đến</h2><Field label="Người nhận" name="receiver" defaultValue={u.name} autoComplete="name" /><Field label="Số điện thoại" name="phone" type="tel" inputMode="tel" defaultValue={u.phone ?? ''} autoComplete="tel" /><Select label="Tỉnh, thành phố" name="province" options={PROVINCES} empty="Chọn tỉnh thành" defaultValue={u.province ?? ''} /><Field label="Địa chỉ" name="address" defaultValue={u.address ?? ''} placeholder="Số nhà, đường, phường xã" autoComplete="street-address" /><Field label="Lời nhắn cho cơ sở" name="note" area optional rows={2} /></section>
      <section className="stack"><h2>Trả tiền</h2><label className="opt"><input type="radio" name="payment" value="cod" defaultChecked /><span><b className="b">Khi nhận hàng</b><br /><span className="small muted">Trả tiền mặt cho người giao.</span></span></label><label className="opt" style={bank ? undefined : { opacity: .55 }}><input type="radio" name="payment" value="bank" disabled={!bank} /><span><b className="b">Chuyển khoản</b><br /><span className="small muted">{bank ? 'Mã VietQR hiện ra sau khi đặt. Tiền vào thẳng tài khoản cơ sở.' : 'Có cơ sở trong giỏ chưa nhận chuyển khoản.'}</span></span></label></section>
      <div className="card stack"><div className="between"><span>Tiền hàng</span><b className="num" style={{ fontSize: 21 }}>{money(total)}</b></div><p className="small muted">Phí giao do cơ sở báo khi xác nhận đơn.{groups.length > 1 ? ` Giỏ này tách thành ${groups.length} đơn, mỗi cơ sở một đơn.` : ''}</p><Submit busy="Đang đặt hàng…">Đặt hàng</Submit></div>
    </Form></div></main>;
}
