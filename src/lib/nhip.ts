import 'server-only';
import { and, count, eq, gte, isNotNull, isNull, lt, or, sql } from 'drizzle-orm';
import { batches, claimRequests, db, passports, scans, settings, users, workshops, type Tx } from '@/db';
import { PEOPLE } from './more-shops';
import { addEvent } from './passport';
import { sha } from './util';

export const DOT = 'k1', DAY = 864e5, VN = 7 * 36e5;
/** Số lượt quét mẫu thêm mỗi ngày. */
const PACE = 58;
/** Xưởng mở cho khách xem thử khu quản lý được quét đều hơn, vì biểu đồ của nó ai cũng xem. */
const SHOWN = 'Gốm Bến Lam', SHOWN_PACE = 14;
export const rnd = (n: number) => Math.floor(Math.random() * n), one = <T,>(a: T[]) => a[rnd(a.length)];
export const mix = <T,>(a: T[]) => a.map((x) => [Math.random(), x] as const).sort((x, y) => x[0] - y[0]).map((x) => x[1]);
/** Một lúc trong ngày, đông nhất buổi trưa và buổi tối, từ 7 tới 22 giờ Việt Nam. */
const HOURS = [7, 8, 9, 9, 10, 10, 11, 11, 12, 13, 14, 15, 15, 16, 17, 18, 19, 19, 20, 20, 20, 21, 21, 22];
export const dayStart = (t: number) => Math.floor((t + VN) / DAY) * DAY - VN;
export const moment = (t: number) => dayStart(t) + one(HOURS) * 36e5 + rnd(36e5);
export const busy = (t: number) => ([0, 6].includes(new Date(t + VN).getUTCDay()) ? 1.55 : 1) * (0.75 + Math.random() * 0.5);
export const chunk = <T,>(a: T[], n = 400) => Array.from({ length: Math.ceil(a.length / n) }, (_, i) => a.slice(i * n, i * n + n));
const HOME: Record<string, [string, string]> = { 'Emma Larsen': ['Copenhagen', 'DK'], 'Lucas Moreau': ['Lyon', 'FR'], 'Hannah Weiss': ['Berlin', 'DE'], 'Kenji Morita': ['Osaka', 'JP'], 'Sofia Bianchi': ['Bologna', 'IT'], 'Daniel Hughes': ['Bristol', 'GB'] };

export type Row = { id: string; workshopId: string; productId: string; createdAt: Date; snapshotHash: string; snapshot: { workshop: { name: string } }; ownerId: string | null };
const COLS = { id: passports.id, workshopId: passports.workshopId, productId: passports.productId, createdAt: passports.createdAt, snapshotHash: passports.snapshotHash, snapshot: passports.snapshot, ownerId: passports.ownerId };

/** Hộ chiếu của đợt dữ liệu mẫu: mọi chiếc ở xưởng mới, và các lô bổ sung ở xưởng dựng từ trước. */
export const pool = (tx: Tx | typeof db): Promise<Row[]> => tx.select(COLS).from(passports).innerJoin(batches, eq(batches.id, passports.batchId)).innerJoin(workshops, eq(workshops.id, passports.workshopId)).where(and(eq(passports.status, 'active'), or(eq(workshops.nap, DOT), and(eq(workshops.demo, true), eq(batches.note, 'Lô bổ sung')))));

const CITY = PEOPLE.map((p) => p[2]);
/** Khách của hộ chiếu mẫu ở đâu, để lượt quét của món đó nằm đúng chỗ. */
async function homes() {
  const names = await db.select({ id: passports.id, name: users.name }).from(passports).innerJoin(users, eq(users.id, passports.ownerId)).where(eq(users.nap, DOT));
  return new Map(names.map((x) => [x.id, { name: x.name, city: PEOPLE.find((p) => p[0] === x.name)?.[2] ?? 'Hanoi' }]));
}
const weigh = (pp: Row[]) => pp.flatMap((p) => (p.ownerId ? [p, p, p] : [p]));
const shown = (pp: Row[]) => pp.filter((p) => p.snapshot.workshop.name === SHOWN);

/** Mỗi món đồ ở yên một nơi, do ít người quét. Món đã theo khách nước ngoài về thì có lượt quét ở nhà họ. */
export function scanOf(p: Row, at: number, now: number, owner: Map<string, { name: string; city: string }>): (typeof scans.$inferInsert)[] {
  if (at > now || at < +p.createdAt) return [];
  const k = parseInt(p.id.slice(0, 8), 16), u = owner.get(p.id), far = u && HOME[u.name] && k % 2 ? HOME[u.name] : null;
  return [{ passportId: p.id, workshopId: p.workshopId, via: rnd(9) ? 'qr' : 'nfc', visitor: sha(`${p.id}:${rnd(3) ? rnd(2) : rnd(40)}`).slice(0, 16), city: far ? far[0] : u?.city ?? CITY[k % CITY.length], country: far ? far[1] : 'VN', createdAt: new Date(at) }];
}

/**
 * Nhịp hằng ngày của dữ liệu mẫu: thêm vài chục lượt quét và thỉnh thoảng một người đứng tên, để biểu đồ không đứt đoạn.
 * Dòng `nhip` trong bảng settings giữ lần chạy trước. Ghi `tat` vào đó thì ngừng hẳn. Không có dòng này thì không làm gì.
 */
export async function nhip() {
  const now = Date.now(), [row] = await db.select().from(settings).where(eq(settings.key, 'nhip')), prev = row ? Date.parse(row.value) : NaN;
  if (!prev || now - prev < 3 * 36e5 || now > Date.UTC(2027, 3, 1)) return 0;
  const [mine] = await db.update(settings).set({ value: new Date(now).toISOString() }).where(and(eq(settings.key, 'nhip'), eq(settings.value, row.value))).returning();
  if (!mine) return 0; // người khác vừa chạy rồi
  const from = Math.max(prev, now - 14 * DAY), pp = await pool(db);
  if (!pp.length) return 0;
  const cityOf = await homes(), out: (typeof scans.$inferInsert)[] = [], bags = [[weigh(pp), PACE], [weigh(shown(pp)), SHOWN_PACE]] as const;
  for (let t = dayStart(from); t < now; t += DAY) for (const [bag, pace] of bags) if (bag.length) for (let k = Math.round(pace * busy(t + DAY / 2)); k > 0; k--) { const at = moment(t + DAY / 2); if (at > from) out.push(...scanOf(one(bag), at, now, cityOf)); }
  for (const part of chunk(out)) await db.insert(scans).values(part);
  if (Math.random() < Math.min(0.9, ((now - from) / DAY) * 0.8)) {
    const [p] = await db.select(COLS).from(passports).innerJoin(workshops, eq(workshops.id, passports.workshopId)).where(and(eq(workshops.nap, DOT), isNull(passports.ownerId), eq(passports.status, 'active'), sql`not exists (select 1 from ${claimRequests} where ${claimRequests.passportId} = ${passports.id})`)).orderBy(sql`random()`).limit(1);
    const [u] = await db.select({ id: users.id }).from(users).where(and(eq(users.nap, DOT), isNotNull(users.province))).orderBy(sql`random()`).limit(1);
    if (p && u) await db.transaction(async (tx) => { const at = new Date(now - rnd(60) * 6e4); const [ok] = await tx.update(passports).set({ ownerId: u.id, claimedAt: at }).where(and(eq(passports.id, p.id), isNull(passports.ownerId))).returning({ id: passports.id }); if (ok) await addEvent(tx, p, 'claimed', '', u.id, at); });
  }
  return out.length;
}

/** Bù lượt quét mẫu cho bảy ngày gần nhất, để đường biểu đồ không tụt sau ngày lượt quét cũ dừng lại. Chạy một lần. */
export async function level() {
  const now = Date.now(), pp = await pool(db);
  if (!pp.length) return 0;
  const cityOf = await homes(), out: (typeof scans.$inferInsert)[] = [];
  for (let t = dayStart(now) - 6 * DAY; t < now; t += DAY) {
    const [{ n }] = await db.select({ n: count() }).from(scans).where(and(gte(scans.createdAt, new Date(t)), lt(scans.createdAt, new Date(t + DAY)))), bag = weigh(pp.filter((p) => +p.createdAt < t));
    if (bag.length) for (let k = Math.round(92 * busy(t + DAY / 2) * Math.min(1, (now - t) / DAY)) - n; k > 0; k--) out.push(...scanOf(one(bag), Math.min(moment(t + DAY / 2), t + DAY - 1), now, cityOf));
  }
  for (const part of chunk(out)) await db.insert(scans).values(part);
  return out.length;
}

/** Bù riêng cho xưởng xem thử trong bảy ngày gần nhất. Chạy một lần. */
export async function levelShown() {
  const now = Date.now(), pp = shown(await pool(db));
  if (!pp.length) return 0;
  const cityOf = await homes(), out: (typeof scans.$inferInsert)[] = [];
  for (let t = dayStart(now) - 6 * DAY; t < now; t += DAY) {
    const [{ n }] = await db.select({ n: count() }).from(scans).where(and(eq(scans.workshopId, pp[0].workshopId), gte(scans.createdAt, new Date(t)), lt(scans.createdAt, new Date(t + DAY)))), bag = weigh(pp.filter((p) => +p.createdAt < t));
    if (bag.length) for (let k = Math.round(16 * busy(t + DAY / 2) * Math.min(1, (now - t) / DAY)) - n; k > 0; k--) out.push(...scanOf(one(bag), Math.min(moment(t + DAY / 2), t + DAY - 1), now, cityOf));
  }
  for (const part of chunk(out)) await db.insert(scans).values(part);
  return out.length;
}
