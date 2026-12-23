import 'server-only';
import { and, count, eq, gte, sql, type SQL } from 'drizzle-orm';
import { db, orders, scans } from '@/db';
export async function scansByDay(days: number, where?: SQL) {
  const from = new Date(Date.now() - (days - 1) * 864e5);
  const d = sql<string>`to_char(${scans.createdAt} at time zone 'Asia/Ho_Chi_Minh', 'YYYY-MM-DD')`;
  const rows = await db.select({ d, n: count() }).from(scans).where(and(gte(scans.createdAt, new Date(from.getTime() - 864e5)), where)).groupBy(sql`1`);
  const m = new Map(rows.map((r) => [r.d, r.n]));
  return Array.from({ length: days }, (_, i) => { const k = new Date(from.getTime() + i * 864e5).toLocaleDateString('en-CA', { timeZone: 'Asia/Ho_Chi_Minh' }); return { d: `${k.slice(8)}/${k.slice(5, 7)}`, n: m.get(k) ?? 0 }; });
}
export async function revenue(workshopId: string | null, since: Date) {
  const [r] = await db.select({ total: sql<number>`coalesce(sum(${orders.total}), 0)::bigint`, fee: sql<number>`coalesce(sum(${orders.commission}), 0)::bigint`, n: count() }).from(orders).where(and(eq(orders.status, 'done'), gte(orders.doneAt, since), workshopId ? eq(orders.workshopId, workshopId) : undefined));
  return { total: Number(r.total), fee: Number(r.fee), n: r.n };
}
export const daysAgo = (n: number) => new Date(Date.now() - n * 864e5);
