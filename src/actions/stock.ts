'use server';
import { and, eq, inArray } from 'drizzle-orm';
import { redirect } from 'next/navigation';
import { db, nfcTags, passports } from '@/db';
import { act } from '@/lib/act';
import { actWorkshop } from '@/lib/auth';
import { L } from '@/lib/fmt';
import { guard } from '@/lib/limit';
import { cleanCode } from '@/lib/passport';
import { move, whereIs, WHY } from '@/lib/stock';
import { cleanUid } from '@/lib/tag';
import { Oops, str } from '@/lib/util';
import { newPairCode } from '@/lib/writer';

const codesOf = (fd: FormData) => String(fd.get('codes') ?? '').split(/[\s,]+/).map(cleanCode).filter((c) => c.length === 10);

/** Vừa quét được một mã hay một số chip: món nào, đang ở đâu. */
export const findPiece = act(async (fd) => {
  const { workshop: w } = await actWorkshop(fd), uid = cleanUid(String(fd.get('uid') ?? '')), c = cleanCode(String(fd.get('code') ?? ''));
  // Chip chống giả nằm ở bảng chip, thẻ thường ghi ngay trên hộ chiếu. Loại nào áp vào cũng phải nhận ra.
  const id = uid ? (await db.select({ id: nfcTags.passportId }).from(nfcTags).where(eq(nfcTags.uid, uid)))[0]?.id ?? (await db.select({ id: passports.id }).from(passports).where(and(eq(passports.workshopId, w.id), eq(passports.plainUid, uid))))[0]?.id : null;
  if (uid && !id) throw new Oops(L('Chip này chưa gắn vào món nào của xưởng.', 'This chip is not attached to any of your pieces.'));
  const p = await db.query.passports.findFirst({ where: and(eq(passports.workshopId, w.id), id ? eq(passports.id, id) : eq(passports.code, c)), with: { product: { columns: { name: true } } } });
  if (!p) throw new Oops(L('Tem này không phải của xưởng mình.', 'This tag does not belong to your workshop.'));
  return { data: { code: p.code, name: p.product.name, serial: String(p.serial), at: whereIs(p), place: p.place } };
}, { guest: true });
export const moveStock = act(async (fd) => {
  const { workshop: w, user } = await actWorkshop(fd), kind = fd.get('kind') === 'out' ? 'out' as const : 'in' as const, why = String(fd.get('why') ?? '');
  if (kind === 'out' && !(why in WHY)) throw new Oops(L('Chọn lý do xuất kho.', 'Choose why it is leaving.'));
  const r = await move({ workshopId: w.id, codes: codesOf(fd), kind, why, place: str(fd, 'place', 'chỗ để', { max: 60 }), userId: user.id });
  if (!r.done) throw new Oops(kind === 'out' ? L('Các món này đã rời kho từ trước.', 'These pieces have already left the stock.') : L('Các món này đang ở đúng chỗ đó, hoặc đã có chủ.', 'These pieces are already there, or already have an owner.'));
  const tail = r.skip ? [` Bỏ qua ${r.skip} món.`, ` Skipped ${r.skip}.`] : ['', ''];
  return { ok: kind === 'out' ? L(`Đã xuất ${r.done} món.${tail[0]}`, `${r.done} checked out.${tail[1]}`) : L(`Đã ghi ${r.done} món vào kho.${tail[0]}`, `${r.done} in stock.${tail[1]}`) };
});
/** Kết thúc kiểm kho: đánh dấu những món vừa thấy, rồi sang trang đối chiếu. */
export const finishCheck = act(async (fd) => {
  const { workshop: w } = await actWorkshop(fd), codes = [...new Set(codesOf(fd))].slice(0, 2000), place = str(fd, 'place', 'chỗ để', { max: 60 });
  if (!codes.length) throw new Oops(L('Chưa quét món nào.', 'Nothing scanned yet.'));
  const at = new Date();
  await db.update(passports).set({ seenAt: at }).where(and(eq(passports.workshopId, w.id), inArray(passports.code, codes)));
  redirect(`/xuong/${w.slug}/kho/kiem?luc=${at.getTime()}${place ? `&cho=${encodeURIComponent(place)}` : ''}`);
});
/** Mã để app ghi chip cho xưởng này. App tự nhận khi bấm trong app, máy khác thì gõ tay. */
export const pairShop = act(async (fd) => {
  const { workshop: w, user } = await actWorkshop(fd, { approved: true });
  await guard(`pair-shop:${user.id}`, 60, 3600);
  return { data: { code: await newPairCode(user.id, w.id) } };
});
/** Bỏ thẻ thường khỏi một món: thẻ hỏng, bong, hoặc muốn dùng lại thẻ cho món khác. */
export const dropPlain = act(async (fd) => {
  const { workshop: w } = await actWorkshop(fd);
  await db.update(passports).set({ plainUid: '', plainAt: null }).where(and(eq(passports.workshopId, w.id), eq(passports.code, cleanCode(String(fd.get('code') ?? '')))));
  return { ok: L('Đã bỏ thẻ. Thẻ cũ dùng lại cho món khác được.', 'Tag removed. You can reuse it on another piece.') };
});
