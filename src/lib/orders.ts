import 'server-only';
import { and, eq, inArray, isNull, sql } from 'drizzle-orm';
import { orderItems, orders, passports, products, type OrderStatus, type Tx } from '@/db';
import { addEvent } from './passport';
import { L } from '@/lib/fmt';
import { Oops } from './util';

/** Chuyển trạng thái có điều kiện, tránh hai người bấm cùng lúc. */
export async function move(tx: Tx, orderId: string, from: OrderStatus[], set: Partial<typeof orders.$inferInsert>) {
  const [o] = await tx.update(orders).set(set).where(and(eq(orders.id, orderId), inArray(orders.status, from))).returning();
  if (!o) throw new Oops(L('Đơn vừa đổi trạng thái. Tải lại trang để xem mới nhất.', 'This order just changed. Reload to see the latest.'));
  return o;
}
export async function cancel(tx: Tx, orderId: string, from: OrderStatus[], reason: string) {
  const o = await move(tx, orderId, from, { status: 'cancelled', cancelReason: reason, cancelledAt: new Date() });
  const items = await tx.select().from(orderItems).where(eq(orderItems.orderId, orderId));
  for (const i of items) if (i.productId) await tx.update(products).set({ stock: sql`${products.stock} + ${i.qty}` }).where(eq(products.id, i.productId));
  if (items.length) await tx.update(passports).set({ orderItemId: null }).where(and(inArray(passports.orderItemId, items.map((i) => i.id)), isNull(passports.ownerId)));
  return o;
}
/** Khách nhận hàng: đơn hoàn tất và hộ chiếu sang tên người mua. */
export async function finish(tx: Tx, orderId: string) {
  const at = new Date();
  const o = await move(tx, orderId, ['shipping'], { status: 'done', doneAt: at, paidAt: sql`coalesce(${orders.paidAt}, now())` as unknown as Date });
  const ps = await tx.select({ id: passports.id, snapshotHash: passports.snapshotHash }).from(passports)
    .innerJoin(orderItems, eq(orderItems.id, passports.orderItemId)).where(and(eq(orderItems.orderId, orderId), isNull(passports.ownerId)));
  for (const p of ps) {
    await tx.update(passports).set({ ownerId: o.buyerId, claimedAt: at }).where(eq(passports.id, p.id));
    await addEvent(tx, p, 'claimed', 'Mua qua CHẠM', o.buyerId);
  }
  return { order: o, passports: ps.length };
}
