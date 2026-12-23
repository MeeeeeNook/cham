'use server';
import { and, eq, gt, gte, isNull, sql } from 'drizzle-orm';
import { redirect } from 'next/navigation';
import { cartItems, db, favorites, notifications, orderItems, orders, passports, products, reports, reviews, transfers, users } from '@/db';
import { act } from '@/lib/act';
import { actUser, clientIp, getUser } from '@/lib/auth';
import { COMMISSION, PROVINCES, REPORT_REASON } from '@/lib/format';
import { guard } from '@/lib/limit';
import { admins, notify, staffOf } from '@/lib/notify';
import { cancel, finish } from '@/lib/orders';
import { addEvent, cleanCode, showCode } from '@/lib/passport';
import { L } from '@/lib/fmt';
import { code, int, mustId, normPhone, Oops, sha, str, token, uid } from '@/lib/util';

export const addToCart = act(async (fd) => {
  const u = await actUser();
  const productId = mustId(fd);
  const qty = int(fd, 'qty', 'số lượng', { min: 1, max: 99 }) ?? 1;
  const p = await db.query.products.findFirst({ where: eq(products.id, productId), with: { workshop: true } });
  if (!p || !p.forSale || p.price == null || p.status !== 'active' || p.workshop.status !== 'approved') throw new Oops(L('Sản phẩm này hiện không bán.', 'This product is not for sale right now.'));
  const [c] = await db.select().from(cartItems).where(and(eq(cartItems.userId, u.id), eq(cartItems.productId, productId)));
  const want = (c?.qty ?? 0) + qty;
  if (want > p.stock) throw new Oops(p.stock ? L(`Chỉ còn ${p.stock} món${c ? `, giỏ của bạn đã có ${c.qty}` : ''}.`, `Only ${p.stock} left${c ? `, and ${c.qty} already in your cart` : ''}.`) : L('Sản phẩm vừa hết hàng.', 'This product just sold out.'));
  await db.insert(cartItems).values({ userId: u.id, productId, qty: want }).onConflictDoUpdate({ target: [cartItems.userId, cartItems.productId], set: { qty: want } });
  if (fd.get('now')) redirect('/gio');
  return { ok: L('Đã thêm vào giỏ.', 'Added to your cart.') };
});
export const setCart = act(async (fd) => {
  const u = await actUser();
  const productId = mustId(fd);
  const qty = int(fd, 'qty', 'số lượng', { max: 99 }) ?? 0;
  const w = and(eq(cartItems.userId, u.id), eq(cartItems.productId, productId));
  if (!qty) { await db.delete(cartItems).where(w); return; }
  const [p] = await db.select({ stock: products.stock }).from(products).where(eq(products.id, productId));
  if (qty > (p?.stock ?? 0)) throw new Oops(L(`Chỉ còn ${p?.stock ?? 0} món.`, `Only ${p?.stock ?? 0} left.`));
  await db.update(cartItems).set({ qty }).where(w);
});

export const checkout = act(async (fd) => {
  const u = await actUser();
  const receiver = str(fd, 'receiver', 'tên người nhận', { required: true, max: 80 });
  const phone = normPhone(str(fd, 'phone', 'số điện thoại', { required: true }));
  if (!phone) throw new Oops(L('Số điện thoại chưa đúng. Cần 10 số, bắt đầu bằng 0.', 'Please enter a Vietnamese phone number: 10 digits, starting with 0.'));
  const address = str(fd, 'address', 'địa chỉ', { required: true, min: 6, max: 200 });
  const province = str(fd, 'province', 'tỉnh thành', { required: true });
  if (!PROVINCES.includes(province)) throw new Oops(L('Chọn tỉnh thành trong danh sách.', 'Choose a province from the list.'));
  const note = str(fd, 'note', 'lời nhắn', { max: 500 });
  const payment = fd.get('payment') === 'bank' ? 'bank' : 'cod';
  await guard(`order:${u.id}`, 20, 3600);
  const seen = int(fd, 'total', 'tổng tiền') ?? 0;
  const made = await db.transaction(async (tx) => {
    const items = await tx.query.cartItems.findMany({ where: eq(cartItems.userId, u.id), with: { product: { with: { workshop: true } } } });
    if (!items.length) throw new Oops(L('Giỏ hàng đang trống.', 'Your cart is empty.'));
    if (items.reduce((a, i) => a + (i.product.price ?? 0) * i.qty, 0) !== seen) throw new Oops(L('Giá hoặc giỏ hàng vừa thay đổi. Tải lại trang để xem tổng tiền mới.', 'Prices or your cart just changed. Reload to see the new total.'));
    const groups = Map.groupBy(items, (i) => i.product.workshopId);
    const out: { id: string; code: string; workshopId: string }[] = [];
    for (const [workshopId, list] of groups) {
      const w = list[0].product.workshop;
      if (w.status !== 'approved') throw new Oops(L(`${w.name} đang tạm ngừng bán. Bỏ sản phẩm này khỏi giỏ giúp nhé.`, `${w.name} has paused sales. Please remove its items from your cart.`));
      if (payment === 'bank' && !w.bankAccount) throw new Oops(L(`${w.name} chưa nhận chuyển khoản. Chọn trả tiền khi nhận hàng.`, `${w.name} does not take bank transfers yet. Choose cash on delivery.`));
      let total = 0;
      for (const i of [...list].sort((a, b) => a.productId.localeCompare(b.productId))) {
        const [ok] = await tx.update(products).set({ stock: sql`${products.stock} - ${i.qty}` })
          .where(and(eq(products.id, i.productId), gte(products.stock, i.qty), eq(products.forSale, true), eq(products.status, 'active'))).returning({ price: products.price });
        if (!ok || ok.price == null) throw new Oops(L(`${i.product.name} không còn đủ hàng. Giảm số lượng rồi đặt lại.`, `Not enough stock of ${i.product.nameEn || i.product.name}. Lower the quantity and try again.`));
        total += ok.price * i.qty;
      }
      const [o] = await tx.insert(orders).values({ code: 'CH' + code(6), buyerId: u.id, workshopId, receiver, phone, address, province, note, payment, total, commission: Math.round(total * COMMISSION) }).returning();
      await tx.insert(orderItems).values(list.map((i) => ({ orderId: o.id, productId: i.productId, name: i.product.name, price: i.product.price!, qty: i.qty })));
      out.push({ id: o.id, code: o.code, workshopId });
    }
    await tx.delete(cartItems).where(eq(cartItems.userId, u.id));
    if (!u.address) await tx.update(users).set({ address, province }).where(eq(users.id, u.id));
    return out;
  });
  for (const o of made) await notify(await staffOf(o.workshopId), { title: 'Có đơn hàng mới', body: `Đơn ${o.code} đang chờ bạn xác nhận.`, href: `/xuong/don/${o.code}` });
  redirect(made.length === 1 ? `/don/${made[0].code}?moi=1` : '/don?moi=1');
});

async function myOrder(fd: FormData, userId: string) {
  const [o] = await db.select().from(orders).where(and(eq(orders.id, mustId(fd)), eq(orders.buyerId, userId)));
  if (!o) throw new Oops(L('Không tìm thấy đơn hàng.', 'Order not found.'));
  return o;
}
export const cancelMine = act(async (fd) => {
  const u = await actUser(), o = await myOrder(fd, u.id);
  await db.transaction((tx) => cancel(tx, o.id, ['pending'], str(fd, 'reason', 'lý do', { max: 200 }) || 'Người mua hủy'));
  await notify(await staffOf(o.workshopId), { title: `Đơn ${o.code} đã bị hủy`, body: 'Người mua hủy trước khi xác nhận.', href: `/xuong/don/${o.code}` });
  return { ok: L('Đã hủy đơn.', 'Order cancelled.') };
});
export const received = act(async (fd) => {
  const u = await actUser(), o = await myOrder(fd, u.id);
  const r = await db.transaction((tx) => finish(tx, o.id));
  await notify(await staffOf(o.workshopId), { title: `Khách đã nhận đơn ${o.code}`, href: `/xuong/don/${o.code}` });
  return { ok: r.passports ? L(`Đã nhận hàng. ${r.passports} hộ chiếu đã vào tủ đồ của bạn.`, `Received. ${r.passports} passport${r.passports > 1 ? 's are' : ' is'} now in your collection.`) : L('Đã nhận hàng.', 'Marked as received.') };
});
export const review = act(async (fd) => {
  const u = await actUser(), o = await myOrder(fd, u.id);
  if (o.status !== 'done') throw new Oops(L('Nhận hàng rồi mới đánh giá được.', 'You can review after receiving the order.'));
  const productId = mustId(fd, 'product');
  const rating = int(fd, 'rating', 'số sao', { min: 1, max: 5, required: true })!;
  const [has] = await db.select({ id: orderItems.id }).from(orderItems).where(and(eq(orderItems.orderId, o.id), eq(orderItems.productId, productId)));
  if (!has) throw new Oops(L('Sản phẩm này không có trong đơn.', 'This product is not in the order.'));
  const body = str(fd, 'body', 'nhận xét', { max: 800 });
  await db.insert(reviews).values({ productId, orderId: o.id, userId: u.id, rating, body }).onConflictDoUpdate({ target: [reviews.orderId, reviews.productId], set: { rating, body } });
  return { ok: L('Cảm ơn bạn đã đánh giá.', 'Thank you for your review.') };
});
export const toggleFavorite = act(async (fd) => {
  const u = await actUser();
  const productId = mustId(fd);
  const gone = await db.delete(favorites).where(and(eq(favorites.userId, u.id), eq(favorites.productId, productId))).returning();
  if (!gone.length) await db.insert(favorites).values({ userId: u.id, productId }).onConflictDoNothing();
});

/* ---------- Sở hữu ---------- */
export const claim = act(async (fd) => {
  const u = await actUser();
  await guard(`claim:${u.id}`, 10, 900, L('Nhập sai quá nhiều lần. Đợi 15 phút rồi thử lại.', 'Too many wrong tries. Wait 15 minutes and try again.'));
  const c = cleanCode(str(fd, 'code', 'mã hộ chiếu', { required: true })), secret = cleanCode(str(fd, 'claim', 'mã sở hữu', { required: true }));
  await guard(`claim-p:${c}`, 20, 86400, L('Mã này bị nhập sai quá nhiều lần hôm nay. Thử lại vào ngày mai hoặc liên hệ cơ sở.', 'Too many wrong codes for this piece today. Try again tomorrow or contact the workshop.'));
  await db.transaction(async (tx) => {
    const [p] = await tx.select().from(passports).where(eq(passports.code, c)).for('update');
    if (!p || p.claimCode !== secret) throw new Oops(L('Mã sở hữu chưa đúng. Mã gồm 6 ký tự, in trên phần giấy kèm theo tem.', 'That ownership code is not correct. It has 6 characters, printed on the slip that came with the tag.'));
    if (p.status !== 'active') throw new Oops(L('Hộ chiếu này đã bị thu hồi nên không nhận được.', 'This passport was recalled and cannot be registered.'));
    if (p.ownerId === u.id) throw new Oops(L('Món đồ này đã ở trong tủ đồ của bạn.', 'This piece is already in your collection.'));
    if (p.ownerId) throw new Oops(L('Món đồ này đã có chủ. Nếu bạn vừa mua mới, hãy báo cho CHẠM vì tem có thể đã bị sao chép.', 'This piece already has an owner. If you just bought it new, please report it: the tag may have been copied.'));
    if (p.orderItemId) {
      const [o] = await tx.select({ status: orders.status, buyer: orders.buyerId }).from(orderItems).innerJoin(orders, eq(orders.id, orderItems.orderId)).where(eq(orderItems.id, p.orderItemId));
      if (o?.status === 'shipping' && o.buyer !== u.id) throw new Oops(L('Món đồ này đang được giao cho người mua.', 'This piece is on its way to a buyer.'));
    }
    await tx.update(passports).set({ ownerId: u.id, claimedAt: new Date() }).where(eq(passports.id, p.id));
    await addEvent(tx, p, 'claimed', '', u.id);
  });
  redirect(`/p/${c}?nhan=1`);
});
export const makeTransfer = act(async (fd) => {
  const u = await actUser();
  const [p] = await db.select().from(passports).where(and(eq(passports.id, mustId(fd)), eq(passports.ownerId, u.id)));
  if (!p) throw new Oops(L('Món đồ này không ở trong tủ đồ của bạn.', 'This piece is not in your collection.'));
  const t = token();
  await db.delete(transfers).where(and(eq(transfers.passportId, p.id), isNull(transfers.usedAt)));
  await db.insert(transfers).values({ id: sha(t), passportId: p.id, fromUser: u.id, message: str(fd, 'message', 'lời nhắn', { max: 300 }), expiresAt: new Date(Date.now() + 7 * 864e5) });
  return { data: { path: `/nhan-qua/${t}` } };
});
export const acceptTransfer = act(async (fd) => {
  const u = await actUser();
  const c = await db.transaction(async (tx) => {
    const [t] = await tx.update(transfers).set({ usedAt: new Date() }).where(and(eq(transfers.id, sha(String(fd.get('token') ?? ''))), isNull(transfers.usedAt), gt(transfers.expiresAt, new Date()))).returning();
    if (!t) throw new Oops(L('Đường dẫn này đã dùng hoặc hết hạn. Nhờ người gửi tạo lại.', 'This link was used or has expired. Ask the sender for a new one.'));
    if (t.fromUser === u.id) throw new Oops(L('Đây là món đồ của chính bạn. Gửi đường dẫn này cho người nhận nhé.', 'This is your own piece. Send this link to the person receiving it.'));
    const [p] = await tx.update(passports).set({ ownerId: u.id, claimedAt: new Date() }).where(and(eq(passports.id, t.passportId), eq(passports.ownerId, t.fromUser))).returning();
    if (!p) throw new Oops(L('Món đồ này không còn thuộc về người gửi.', 'This piece no longer belongs to the sender.'));
    await addEvent(tx, p, 'transferred', '', u.id);
    await notify([t.fromUser], { title: L('Món đồ đã sang chủ mới', 'Your piece has a new owner'), body: L(`${p.snapshot.product.name} đã được nhận.`, `${p.snapshot.product.nameEn || p.snapshot.product.name} was accepted.`), href: `/p/${p.code}` }, tx);
    return p.code;
  });
  redirect(`/p/${c}?nhan=1`);
});

export const report = act(async (fd) => {
  await guard(`report:${await clientIp()}`, 10, 3600);
  const u = await getUser();
  const reason = String(fd.get('reason') ?? '');
  if (!(reason in REPORT_REASON)) throw new Oops(L('Chọn lý do báo cáo.', 'Choose a reason.'));
  const detail = str(fd, 'detail', 'mô tả', { required: true, min: 10, max: 1500 });
  const contact = str(fd, 'contact', 'liên hệ', { max: 100 });
  const c = cleanCode(str(fd, 'code', 'mã hộ chiếu', { max: 20 }));
  const [p] = c ? await db.select({ id: passports.id, workshopId: passports.workshopId }).from(passports).where(eq(passports.code, c)) : [];
  const imageId = u ? uid(fd, 'image') : null;
  await db.insert(reports).values({ code: c, passportId: p?.id, workshopId: p?.workshopId, reporterId: u?.id, contact: contact || (u?.phone ?? u?.email ?? ''), reason, detail, imageId });
  await notify([...(await admins()), ...(p ? await staffOf(p.workshopId) : [])], { title: `Báo cáo mới: ${REPORT_REASON[reason as keyof typeof REPORT_REASON]}`, body: c ? `Hộ chiếu ${showCode(c)}` : 'Không kèm mã hộ chiếu', href: p ? `/xuong/canh-bao/${c}` : '/quan-tri/bao-cao' });
  return { ok: L('Đã nhận báo cáo. CHẠM và cơ sở sẽ kiểm tra. Cảm ơn bạn.', 'Report received. CHẠM and the workshop will look into it. Thank you.') };
});
export const readAll = act(async () => {
  const u = await actUser();
  await db.update(notifications).set({ readAt: new Date() }).where(and(eq(notifications.userId, u.id), isNull(notifications.readAt)));
});
