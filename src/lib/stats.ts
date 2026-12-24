import 'server-only';
import { and, count, gte, sql, type SQL } from 'drizzle-orm';
import { db, scans } from '@/db';
export async function scansByDay(days: number, where?: SQL) {
  const from = new Date(Date.now() - (days - 1) * 864e5);
  const d = sql<string>`to_char(${scans.createdAt} at time zone 'Asia/Ho_Chi_Minh', 'YYYY-MM-DD')`;
  const rows = await db.select({ d, n: count() }).from(scans).where(and(gte(scans.createdAt, new Date(from.getTime() - 864e5)), where)).groupBy(sql`1`);
  const m = new Map(rows.map((r) => [r.d, r.n]));
  return Array.from({ length: days }, (_, i) => { const k = new Date(from.getTime() + i * 864e5).toLocaleDateString('en-CA', { timeZone: 'Asia/Ho_Chi_Minh' }); return { d: `${k.slice(8)}/${k.slice(5, 7)}`, n: m.get(k) ?? 0 }; });
}
const DAY = 864e5, VN = 7 * 36e5;
/** 0 giờ, giờ Việt Nam, của ngày đầu trong `n` ngày gần nhất, tính cả hôm nay. Cùng cách chia ngày với scansByDay, để ô tổng và biểu đồ khớp nhau. */
export const daysAgo = (n: number, now = Date.now()) => new Date(Math.floor((now + VN) / DAY) * DAY - VN - (n - 1) * DAY);
