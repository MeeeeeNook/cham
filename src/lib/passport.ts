import 'server-only';
import { and, count, desc, eq, gt, gte, lte, sql } from 'drizzle-orm';
import { batches, db, passportEvents, passports, products, scans, subscriptions, workshops, type EventType, type Snapshot, type Tx } from '@/db';
import { origin } from './auth';
import { FREE_PASSPORTS, MAX_BATCH, PLANS } from './format';
import { code, Oops, sha } from './util';

/** jsonb không giữ thứ tự khóa, nên sắp xếp trước khi băm. */
export function canonical(v: unknown): string {
  if (Array.isArray(v)) return `[${v.map(canonical).join(',')}]`;
  if (v && typeof v === 'object') return `{${Object.keys(v).sort().map((k) => `${JSON.stringify(k)}:${canonical((v as Record<string, unknown>)[k])}`).join(',')}}`;
  return JSON.stringify(v);
}
export const snapshotHash = (s: Snapshot, passportCode: string) => sha(passportCode + '|' + canonical(s));
export const eventHash = (prev: string, type: string, detail: string, at: Date) => sha([prev, type, detail, at.toISOString()].join('|'));

export const cleanCode = (s: string) => s.toUpperCase().replace(/[^0-9A-Z]/g, '');
export const showCode = (c: string) => `${c.slice(0, 5)}-${c.slice(5)}`;
export async function siteUrl() {
  if (process.env.SITE_URL) return process.env.SITE_URL.replace(/\/$/, '');
  if (process.env.VERCEL_ENV === 'production' && process.env.VERCEL_PROJECT_PRODUCTION_URL) return `https://${process.env.VERCEL_PROJECT_PRODUCTION_URL}`;
  return origin();
}

export async function addEvent(tx: Tx, passport: { id: string; snapshotHash: string }, type: EventType, detail: string, actorId: string | null) {
  await tx.select({ id: passports.id }).from(passports).where(eq(passports.id, passport.id)).for('update');
  const [last] = await tx.select({ hash: passportEvents.hash }).from(passportEvents).where(eq(passportEvents.passportId, passport.id)).orderBy(desc(passportEvents.id)).limit(1);
  const prevHash = last?.hash ?? passport.snapshotHash;
  const at = new Date();
  await tx.insert(passportEvents).values({ passportId: passport.id, type, detail, actorId, prevHash, hash: eventHash(prevHash, type, detail, at), at });
}
/** Kiểm tra hồ sơ và nhật ký có bị sửa sau khi cấp không. */
export function intact(p: { code: string; snapshot: Snapshot; snapshotHash: string }, events: { type: string; detail: string; at: Date; prevHash: string; hash: string }[]) {
  if (snapshotHash(p.snapshot, p.code) !== p.snapshotHash) return false;
  let prev = p.snapshotHash;
  for (const e of events) {
    if (e.prevHash !== prev || eventHash(prev, e.type, e.detail, e.at) !== e.hash) return false;
    prev = e.hash;
  }
  return true;
}

export async function planOf(workshopId: string, tx: Tx | typeof db = db) {
  const now = new Date();
  const [sub] = await tx.select().from(subscriptions)
    .where(and(eq(subscriptions.workshopId, workshopId), eq(subscriptions.status, 'active'), lte(subscriptions.startsAt, now), gt(subscriptions.endsAt, now)))
    .orderBy(desc(subscriptions.startsAt)).limit(1);
  const [{ n }] = await tx.select({ n: count() }).from(passports)
    .where(and(eq(passports.workshopId, workshopId), sub ? gte(passports.createdAt, sub.startsAt!) : undefined));
  const limit = sub ? PLANS[sub.plan].limit : FREE_PASSPORTS;
  return { sub: sub ?? null, plan: sub ? PLANS[sub.plan] : null, name: sub ? PLANS[sub.plan].name : 'Dùng thử', used: n, limit, left: Math.max(0, limit - n), nfc: sub ? PLANS[sub.plan].nfc : false };
}

export async function issueBatch(o: { workshopId: string; productId: string; quantity: number; madeOn: string; note: string; userId: string }) {
  if (o.quantity > MAX_BATCH) throw new Oops(`Mỗi lô tối đa ${MAX_BATCH} hộ chiếu. Chia thành nhiều lô giúp nhé.`);
  return db.transaction(async (tx) => {
    // Khóa dòng cơ sở để hai người cấp cùng lúc không vượt hạn mức hay trùng số thứ tự.
    await tx.select({ id: workshops.id }).from(workshops).where(eq(workshops.id, o.workshopId)).for('update');
    const plan = await planOf(o.workshopId, tx);
    if (o.quantity > plan.left) throw new Oops(`Gói ${plan.name} còn ${plan.left} hộ chiếu. Giảm số lượng hoặc nâng gói.`);
    const p = await tx.query.products.findFirst({
      where: and(eq(products.id, o.productId), eq(products.workshopId, o.workshopId)),
      with: { images: { orderBy: (i, { asc }) => asc(i.position) }, artisan: true, workshop: { with: { village: true } } },
    });
    if (!p) throw new Oops('Không tìm thấy sản phẩm.');
    if (p.status !== 'active') throw new Oops('Sản phẩm cần được CHẠM duyệt trước khi cấp hộ chiếu.');
    if (!p.images.length) throw new Oops('Sản phẩm cần ít nhất một ảnh trước khi cấp hộ chiếu.');
    if (!p.materials) throw new Oops('Sản phẩm chưa ghi chất liệu. Bổ sung rồi cấp lại.');
    const snapshot: Snapshot = {
      v: 1,
      product: {
        name: p.name, nameEn: p.nameEn, craft: p.craft, summary: p.summary, summaryEn: p.summaryEn, story: p.story, materials: p.materials, technique: p.technique,
        dimensions: p.dimensions, weight: p.weight, care: p.care, makingDays: p.makingDays, steps: p.steps, images: p.images.map((i) => i.imageId),
        pattern: p.pattern, patternEn: p.patternEn, source: p.source, sourceEn: p.sourceEn, ocop: p.ocop, storyEn: p.storyEn, materialsEn: p.materialsEn, techniqueEn: p.techniqueEn, dimensionsEn: p.dimensionsEn, careEn: p.careEn, stepsEn: p.stepsEn,
      },
      workshop: { name: p.workshop.name, address: p.workshop.address, province: p.workshop.province, village: p.workshop.village?.name ?? null },
      artisan: p.artisan ? { name: p.artisan.name, title: p.artisan.title, titleEn: p.artisan.titleEn } : null,
      madeOn: o.madeOn,
    };
    const [{ max }] = await tx.select({ max: sql<number>`coalesce(max(${passports.serial}), 0)::int` }).from(passports).where(eq(passports.productId, p.id));
    const [batch] = await tx.insert(batches).values({ workshopId: o.workshopId, productId: p.id, quantity: o.quantity, madeOn: o.madeOn, note: o.note, createdBy: o.userId }).returning();
    const at = new Date();
    const rows = Array.from({ length: o.quantity }, (_, i) => {
      const c = code(10);
      return { code: c, claimCode: code(6), serial: max + i + 1, workshopId: o.workshopId, productId: p.id, batchId: batch.id, snapshot, snapshotHash: snapshotHash(snapshot, c), createdAt: at };
    });
    const made = await tx.insert(passports).values(rows).returning({ id: passports.id, h: passports.snapshotHash });
    const detail = snapshot.workshop.name;
    await tx.insert(passportEvents).values(made.map((m) => ({ passportId: m.id, type: 'issued' as const, detail, actorId: o.userId, prevHash: m.h, hash: eventHash(m.h, 'issued', detail, at), at })));
    return batch;
  });
}

export type Risk = { cities: number; people: number; watch: boolean };
/** Dấu hiệu tem bị sao chép: một món đồ không thể ở nhiều nơi trong vài ngày. */
export async function riskOf(passportId: string): Promise<Risk> {
  const [r] = await db.select({
    cities: sql<number>`count(distinct ${scans.city})::int`, people: sql<number>`count(distinct ${scans.visitor})::int`,
  }).from(scans).where(and(eq(scans.passportId, passportId), gt(scans.createdAt, new Date(Date.now() - 7 * 864e5))));
  return { ...r, watch: r.cities >= 4 || r.people >= 30 };
}
