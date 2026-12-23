import Link from 'next/link';
import { asc, eq } from 'drizzle-orm';
import { checkout, setCart } from '@/actions/buyer';
import { ActButton, Field, Form, Select, Submit } from '@/components/client';
import { Bar, Empty, Thumb } from '@/components/ui';
import { cartItems, db } from '@/db';
import { pageUser } from '@/lib/auth';
import { PROVINCES } from '@/lib/format';
import { getF, meta } from '@/lib/lang';
export const generateMetadata = meta('Giỏ hàng', 'Cart');
export default async function Page() {
  const { c, money, t } = await getF();
  const u = await pageUser('/gio');
  const items = await db.query.cartItems.findMany({ where: eq(cartItems.userId, u.id), orderBy: asc(cartItems.createdAt), with: { product: { with: { workshop: true, images: { orderBy: (i, { asc }) => asc(i.position), limit: 1 } } } } });
  if (!items.length) return <main className="page"><Bar title={t('Giỏ hàng', 'Cart')} back="/tim" /><Empty title={t('Giỏ hàng đang trống', 'Your cart is empty')} craft="may"><Link className="btn" href="/tim">{t('Xem sản phẩm', 'Browse products')}</Link></Empty></main>;
  const groups = [...Map.groupBy(items, (i) => i.product.workshopId).values()];
  const total = items.reduce((a, i) => a + (i.product.price ?? 0) * i.qty, 0);
  const bank = groups.every((g) => g[0].product.workshop.bankAccount);
  return <main className="page"><Bar title={t('Giỏ hàng', 'Cart')} back="/tim" /><div className="stack l">
    {groups.map((g) => <section key={g[0].product.workshopId} className="stack"><h2>{g[0].product.workshop.name}</h2><div className="list">{g.map(({ product: p, qty }) => { const bad = !p.forSale || p.status !== 'active' || p.stock < qty; return <div key={p.id} className="row top"><Thumb id={p.images[0]?.imageId} craft={p.craft} /><div className="grow stack s"><Link href={`/san-pham/${p.id}`} className="b">{c(p.name, p.nameEn)}</Link><span className="num">{money(p.price ?? 0)}</span>{bad && <span className="tag bad" style={{ justifySelf: 'start' }}>{p.stock ? t(`Chỉ còn ${p.stock}`, `Only ${p.stock} left`) : t('Hết hàng', 'Sold out')}</span>}<div className="between"><span className="stepper"><ActButton action={setCart} hidden={{ id: p.id, qty: String(qty - 1) }} className="" label={qty === 1 ? t('Bỏ khỏi giỏ', 'Remove from cart') : t('Bớt một', 'One less')}>−</ActButton><output>{qty}</output><ActButton action={setCart} hidden={{ id: p.id, qty: String(qty + 1) }} className="" label={t('Thêm một', 'One more')}>+</ActButton></span><ActButton action={setCart} hidden={{ id: p.id, qty: '0' }} className="btn alt sm">{t('Bỏ', 'Remove')}</ActButton></div></div></div>; })}</div></section>)}
    <Form action={checkout} hidden={{ total: String(total) }} className="stack l">
      <section className="stack"><h2>{t('Giao đến', 'Deliver to')}</h2><Field label={t('Người nhận', 'Recipient')} name="receiver" defaultValue={u.name} autoComplete="name" /><Field label={t('Số điện thoại', 'Phone number')} name="phone" type="tel" inputMode="tel" defaultValue={u.phone ?? ''} autoComplete="tel" /><Select label={t('Tỉnh, thành phố', 'Province or city')} name="province" options={PROVINCES} empty={t('Chọn tỉnh thành', 'Choose a province')} defaultValue={u.province ?? ''} /><Field label={t('Địa chỉ', 'Address')} name="address" defaultValue={u.address ?? ''} placeholder={t('Số nhà, đường, phường xã', 'Street, ward')} autoComplete="street-address" /><Field label={t('Lời nhắn cho cơ sở', 'Note to the workshop')} name="note" area optional rows={2} /></section>
      <section className="stack"><h2>{t('Trả tiền', 'Payment')}</h2><label className="opt"><input type="radio" name="payment" value="cod" defaultChecked /><span><b className="b">{t('Khi nhận hàng', 'Cash on delivery')}</b><br /><span className="small muted">{t('Trả tiền mặt cho người giao.', 'Pay the courier in cash.')}</span></span></label><label className="opt" style={bank ? undefined : { opacity: .55 }}><input type="radio" name="payment" value="bank" disabled={!bank} /><span><b className="b">{t('Chuyển khoản', 'Bank transfer')}</b><br /><span className="small muted">{bank ? t('Mã VietQR hiện ra sau khi đặt. Tiền vào thẳng tài khoản cơ sở.', 'A VietQR code appears after you order. Money goes straight to the workshop.') : t('Có cơ sở trong giỏ chưa nhận chuyển khoản.', 'A workshop in your cart does not take transfers yet.')}</span></span></label></section>
      <div className="card stack"><div className="between"><span>{t('Tiền hàng', 'Items total')}</span><b className="num" style={{ fontSize: 21 }}>{money(total)}</b></div><p className="small muted">{t('Phí giao do cơ sở báo khi xác nhận đơn.', 'The workshop tells you the delivery fee when it confirms. Delivery within Vietnam.')}{groups.length > 1 ? t(` Giỏ này tách thành ${groups.length} đơn, mỗi cơ sở một đơn.`, ` This cart becomes ${groups.length} orders, one per workshop.`) : ''}</p><Submit busy={t('Đang đặt hàng…', 'Placing order…')}>{t('Đặt hàng', 'Place order')}</Submit></div>
    </Form></div></main>;
}
