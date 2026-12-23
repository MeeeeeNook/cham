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
export const daysAgo = (n: number) => new Date(Date.now() - n * 864e5);

/** Existing rows remain untouched. A false test flag means the event was not
 * identified as test/demo at capture; it is not proof of organic traffic. */
export const knownScanTest = sql<boolean>`(${scans.testActivity} is true or ${scans.provenance} = 'nfc_simulated')`;
export const scanNotFlagged = sql<boolean>`(${scans.testActivity} is false and ${scans.provenance} in ('qr_link','nfc_registered'))`;
export async function scanSummary(where?:SQL) {
 const [r]=await db.select({
  total:count(),
  browsers:sql<number>`count(distinct ${scans.visitor})::int`,
  link:sql<number>`count(*) filter (where ${scans.via}='qr')::int`,
  registered:sql<number>`count(*) filter (where ${scans.provenance}='nfc_registered')::int`,
  simulated:sql<number>`count(*) filter (where ${scans.provenance}='nfc_simulated')::int`,
  legacyNfc:sql<number>`count(*) filter (where ${scans.via}='nfc' and ${scans.provenance} is null)::int`,
  knownTest:sql<number>`count(*) filter (where ${knownScanTest})::int`,
  notFlagged:sql<number>`count(*) filter (where ${scanNotFlagged})::int`,
 }).from(scans).where(where);
 return {...r,legacyContext:r.total-r.knownTest-r.notFlagged};
}
