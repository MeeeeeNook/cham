import 'server-only';
import { and, eq, inArray, isNull, ne, sql } from 'drizzle-orm';
import { db, passports, stockMoves, type MoveKind, type Tx } from '@/db';
import { L } from './fmt';
import { Oops } from './util';

/** Lý do món đồ rời kho. */
export const WHY: Record<string, [string, string]> = { sold: ['Đã bán', 'Sold'], gift: ['Tặng', 'Given away'], broken: ['Hỏng, vỡ', 'Broken'], lost: ['Thất lạc', 'Missing'], other: ['Lý do khác', 'Other'] };
/** Còn trong kho: hộ chiếu còn hiệu lực, chưa xuất, chưa ai đứng tên. */
export const inStock = and(eq(passports.status, 'active'), isNull(passports.outAt), isNull(passports.ownerId))!;
export type Where = 'in' | 'out' | 'owned' | 'recalled';
export const whereIs = (p: { status: string; ownerId: string | null; outAt: Date | null }): Where => (p.status === 'recalled' ? 'recalled' : p.ownerId ? 'owned' : p.outAt ? 'out' : 'in');

/** Các chỗ để hàng xưởng từng ghi, chỗ nhiều món đứng trước. */
export async function places(workshopId: string) {
  return db.select({ place: passports.place, n: sql<number>`count(*) filter (where ${inStock})::int` }).from(passports).where(and(eq(passports.workshopId, workshopId), ne(passports.place, ''))).groupBy(passports.place).orderBy(sql`2 desc`, passports.place).limit(20);
}
/** Ghi một lượt nhập hoặc xuất cho nhiều món. Món nào không hợp lệ thì bỏ qua và đếm lại cho người dùng biết. */
export async function move(o: { workshopId: string; codes: string[]; kind: MoveKind; why?: string; place?: string; userId: string }) {
  const codes = [...new Set(o.codes)].slice(0, 300);
  if (!codes.length) throw new Oops(L('Chưa có món nào. Quét tem trước đã.', 'Nothing scanned yet. Scan a tag first.'));
  return db.transaction(async (tx: Tx) => {
    const ps = await tx.select().from(passports).where(and(eq(passports.workshopId, o.workshopId), inArray(passports.code, codes))).orderBy(passports.id).for('update');
    // Nhập: món đã có chủ hoặc bị thu hồi thì thôi. Món đang trong kho mà ghi chỗ khác thì tính là chuyển chỗ.
    const go = ps.filter((p) => { const at = whereIs(p); return o.kind === 'out' ? at === 'in' : at === 'out' || (at === 'in' && !!o.place && o.place !== p.place); });
    if (go.length) {
      await tx.update(passports).set(o.kind === 'out' ? { outAt: new Date(), outWhy: o.why ?? 'other' } : { outAt: null, outWhy: '', ...(o.place ? { place: o.place } : {}) }).where(inArray(passports.id, go.map((p) => p.id)));
      await tx.insert(stockMoves).values(go.map((p) => ({ workshopId: o.workshopId, passportId: p.id, kind: o.kind, why: o.kind === 'out' ? o.why ?? 'other' : '', place: o.kind === 'in' ? o.place || p.place : p.place, userId: o.userId })));
    }
    return { done: go.length, skip: codes.length - go.length };
  });
}
