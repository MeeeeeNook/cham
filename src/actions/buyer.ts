'use server';
import { and, eq, gt, gte, isNull, sql } from 'drizzle-orm';
import { redirect } from 'next/navigation';
import { cartItems, db, favorites, notifications, orderItems, orders, passports, products, reports, reviews, transfers, users } from '@/db';
import { act } from '@/lib/act';
import { actUser, clientIp, getUser } from '@/lib/auth';
import { COMMISSION, PROVINCES, REPORT_REASON } from '@/lib/format';
import { guard } from '@/lib/limit';
import { admins, notify, staffOf } from '@/lib/notify';
import { addEvent, cleanCode, showCode } from '@/lib/passport';
import { L } from '@/lib/fmt';
import { code, int, mustId, normPhone, Oops, sha, str, token, uid } from '@/lib/util';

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
