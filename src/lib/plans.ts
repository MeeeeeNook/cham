import 'server-only';
import { and, eq, gt } from 'drizzle-orm';
import { subscriptions, workshops, type Tx } from '@/db';
import { PLANS } from './format';
import { notify } from './notify';
import { Oops } from './util';

/** Bật hoặc từ chối một đăng ký đang chờ. Dùng chung cho quản trị bấm tay và SePay. */
export async function settlePlan(tx: Tx, id: string, ok: boolean) {
  const [s] = await tx.select().from(subscriptions).where(and(eq(subscriptions.id, id), eq(subscriptions.status, 'pending'))).for('update');
  if (!s) throw new Oops('Đăng ký này đã được xử lý.');
  // Gói cũ dừng ngay khi gói mới bắt đầu, để hạn mức không bị tính chồng.
  const startsAt = new Date(), endsAt = new Date(startsAt); endsAt.setFullYear(endsAt.getFullYear() + 1);
  if (ok) await tx.update(subscriptions).set({ endsAt: startsAt }).where(and(eq(subscriptions.workshopId, s.workshopId), eq(subscriptions.status, 'active'), gt(subscriptions.endsAt, startsAt)));
  await tx.update(subscriptions).set(ok ? { status: 'active', startsAt, endsAt } : { status: 'rejected' }).where(eq(subscriptions.id, id));
  const [w] = await tx.select().from(workshops).where(eq(workshops.id, s.workshopId));
  await notify([w.ownerId], { title: ok ? `Gói ${PLANS[s.plan].name} đã bật` : `Chưa nhận được tiền gói ${PLANS[s.plan].name}`, body: ok ? 'Dùng được trong 12 tháng.' : 'Kiểm tra lại giao dịch hoặc liên hệ CHẠM.', href: `/xuong/${w.slug}/goi` }, tx);
}
