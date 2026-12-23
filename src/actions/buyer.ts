'use server';
import { and, eq, gt, gte, isNull, sql } from 'drizzle-orm';
import { redirect } from 'next/navigation';
import { cartItems, db, favorites, notifications, orderItems, orders, passports, products, reports, reviews, transfers, users } from '@/db';
import { act } from '@/lib/act';
import { actUser, clientIp, getUser } from '@/lib/auth';
import { PROVINCES, REPORT_REASON } from '@/lib/format';
import { guard } from '@/lib/limit';
import { admins, notify, staffOf } from '@/lib/notify';
import QRCode from 'qrcode';
import { addEvent, cleanCode, settle, showCode, siteUrl } from '@/lib/passport';
import { insertBuyerReport, invalidReportPhoto } from '@/lib/report-evidence';
import { ownerProof } from '@/lib/tap';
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
  await guard(`claim-p:${c}`, 20, 86400, L('Mã này bị nhập sai quá nhiều lần hôm nay. Thử lại vào ngày mai hoặc liên hệ xưởng.', 'Too many wrong codes for this piece today. Try again tomorrow or contact the workshop.'));
  await db.transaction(async (tx) => {
    const [p] = await tx.select().from(passports).where(eq(passports.code, c)).for('update');
    if (!p || p.claimCode !== secret) throw new Oops(L('Mã sở hữu chưa đúng. Mã gồm 6 ký tự, in trên phần giấy kèm theo tem.', 'That claim code is not correct. It has 6 characters, printed on the slip that came with the tag.'));
    if (p.status !== 'active') throw new Oops(L('Hộ chiếu này đã bị thu hồi nên không nhận được.', 'This passport was recalled and cannot be registered.'));
    if (p.ownerId === u.id) throw new Oops(L('Món đồ này đã ở trong tủ đồ của bạn.', 'This piece is already in your collection.'));
    if (p.ownerId) throw new Oops(L('Món đồ này đã có chủ. Nếu bạn vừa mua mới, hãy báo cho CHẠM vì tem có thể đã bị sao chép.', 'This piece already has an owner. If you just bought it new, please report it: the tag may have been copied.'));
    // Mã trong hộp chỉ dùng một lần. Món từng có chủ (kể cả chủ đã xóa tài khoản) thì phải qua xưởng xác nhận.
    if (p.claimedAt) throw new Oops(L('Mã này đã dùng rồi vì món đồ từng có chủ. Bấm “Mất hộp, mất mã?” để xưởng xác nhận lại cho bạn.', 'This code was already used because the piece had an owner before. Choose “Lost the box or the code?” so the workshop can confirm you.'));
    if (p.orderItemId) {
      const [o] = await tx.select({ status: orders.status, buyer: orders.buyerId }).from(orderItems).innerJoin(orders, eq(orders.id, orderItems.orderId)).where(eq(orderItems.id, p.orderItemId));
      if (o?.status === 'shipping' && o.buyer !== u.id) throw new Oops(L('Món đồ này đang được giao cho người mua.', 'This piece is on its way to a buyer.'));
    }
    await tx.update(passports).set({ ownerId: u.id, claimedAt: new Date() }).where(eq(passports.id, p.id));
    await addEvent(tx, p, 'claimed', '', u.id);
    await settle(tx, p.id, u.id, p.code);
  });
  redirect(`/p/${c}?nhan=1`);
});
export const makeTransfer = act(async (fd) => {
  const u = await actUser();
  const [p] = await db.select().from(passports).where(and(eq(passports.id, mustId(fd)), eq(passports.ownerId, u.id)));
  if (!p) throw new Oops(L('Món đồ này không ở trong tủ đồ của bạn.', 'This piece is not in your collection.'));
  if (p.status !== 'active') throw new Oops(L('Hộ chiếu này đã bị thu hồi nên không sang tên được. Hỏi xưởng trước nhé.', 'This passport was recalled, so it cannot be transferred. Please ask the workshop first.'));
  const t = token();
  await db.delete(transfers).where(and(eq(transfers.passportId, p.id), isNull(transfers.usedAt)));
  await db.insert(transfers).values({ id: sha(t), passportId: p.id, fromUser: u.id, message: str(fd, 'message', 'lời nhắn', { max: 300 }), kind: fd.get('kind') === 'sale' ? 'sale' : 'gift', expiresAt: new Date(Date.now() + 7 * 864e5) });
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
    if (p.status !== 'active') throw new Oops(L('Hộ chiếu này đã bị thu hồi. Đừng nhận hay trả tiền, hãy hỏi xưởng trước.', 'This passport was recalled. Do not accept or pay; ask the workshop first.'));
    await addEvent(tx, p, 'transferred', t.kind === 'sale' ? 'Bán lại' : 'Tặng', u.id);
    await notify([t.fromUser], { title: L('Món đồ đã sang chủ mới', 'Your piece has a new owner'), body: L(`${u.name} đã nhận ${p.snapshot.product.name}, số ${p.serial}.`, `${u.name} accepted ${p.snapshot.product.nameEn || p.snapshot.product.name}, no. ${p.serial}.`), href: `/p/${p.code}` }, tx);
    return p.code;
  });
  redirect(`/p/${c}?nhan=1`);
});

/** Hủy đường dẫn đang chờ người nhận. */
export const cancelTransfer = act(async (fd) => {
  const u = await actUser();
  const gone = await db.delete(transfers).where(and(eq(transfers.passportId, mustId(fd)), eq(transfers.fromUser, u.id), isNull(transfers.usedAt))).returning({ id: transfers.id });
  return { ok: gone.length ? L('Đã hủy. Đường dẫn đã gửi không còn dùng được.', 'Cancelled. The link you sent no longer works.') : L('Không còn đường dẫn nào đang chờ.', 'There was no link waiting.') };
});
/** Người mua lại nhắn chủ đang đứng tên: nhờ sang tên. Không lộ liên hệ của bên nào. */
export const askTransfer = act(async (fd) => {
  const u = await actUser(), c = cleanCode(str(fd, 'code', 'mã hộ chiếu', { required: true }));
  await guard(`xin-ten:${u.id}`, 10, 86400);
  const [p] = await db.select().from(passports).where(eq(passports.code, c));
  if (!p?.ownerId || p.ownerId === u.id) throw new Oops(L('Món này hiện không có chủ nào khác để nhắn.', 'There is no other owner to message right now.'));
  await guard(`xin-ten:${u.id}:${p.id}`, 1, 86400, L('Bạn vừa nhắn chủ món này rồi. Đợi họ trả lời nhé.', 'You already messaged the owner today. Please wait for them.'));
  await notify([p.ownerId], { title: L(`${u.name} nhờ bạn sang tên một món đồ`, `${u.name} asks you to transfer a piece`), body: L(`${p.snapshot.product.name}, số ${p.serial}. Nếu bạn vừa bán hoặc tặng món này cho họ, mở món đồ rồi bấm Sang tên. Không quen thì bỏ qua.`, `${p.snapshot.product.nameEn || p.snapshot.product.name}, no. ${p.serial}. If you sold or gave it to them, open the piece and choose Transfer. If you do not know them, ignore this.`), href: `/p/${p.code}#chu` });
  return { ok: L('Đã nhắn chủ hiện tại. Họ sang tên xong thì bạn có thông báo.', 'We told the current owner. You will be notified when they transfer it.') };
});
/** Mã xác nhận chủ tạo lúc bấm, sống 10 phút. */
export const proofCode = act(async (fd) => {
  const u = await actUser(), [p] = await db.select().from(passports).where(and(eq(passports.id, mustId(fd)), eq(passports.ownerId, u.id)));
  if (!p) throw new Oops(L('Món đồ này không ở trong tủ đồ của bạn.', 'This piece is not in your collection.'));
  if (p.status !== 'active') throw new Oops(L('Hộ chiếu này đã bị thu hồi.', 'This passport was recalled.'));
  const url = `${await siteUrl()}/p/${p.code}?chu=${await ownerProof(p.code, u.id)}`;
  return { data: { url, svg: await QRCode.toString(url, { type: 'svg', margin: 1, errorCorrectionLevel: 'M' }) } };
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
  const imageId = uid(fd, 'image');
  if (fd.getAll('image').length > 1 || (fd.get('image') && (!imageId || !u || u.guest))) throw invalidReportPhoto();
  await insertBuyerReport({ code: c, passportId: p?.id, workshopId: p?.workshopId, reporterId: u?.id, contact: contact || (u?.phone ?? u?.email ?? ''), reason, detail, imageId });
  await notify([...(await admins()), ...(p ? await staffOf(p.workshopId) : [])], { title: `Báo cáo mới: ${REPORT_REASON[reason as keyof typeof REPORT_REASON]}`, body: c ? `Hộ chiếu ${showCode(c)}` : 'Không kèm mã hộ chiếu', href: p ? `/xuong/canh-bao/${c}` : '/quan-tri/bao-cao' });
  return { ok: u ? L('Đã nhận báo cáo. Kết quả sẽ hiện ở mục Tin nhắn và yêu cầu.', 'Report received. The outcome will appear under Messages and requests.') : L('Đã nhận báo cáo. CHẠM và xưởng sẽ kiểm tra. Cảm ơn bạn.', 'Report received. CHẠM and the workshop will look into it. Thank you.') };
});
export const readAll = act(async () => {
  const u = await actUser();
  await db.update(notifications).set({ readAt: new Date() }).where(and(eq(notifications.userId, u.id), isNull(notifications.readAt)));
});
