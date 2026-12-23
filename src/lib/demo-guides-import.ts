import 'server-only';
import { lstat, readFile } from 'node:fs/promises';
import { join } from 'node:path';
import { randomBytes } from 'node:crypto';
import { and, eq, inArray, or } from 'drizzle-orm';
import { db, images, posts, settings, users, villages, workshops } from '@/db';
import { combineDemoGuides, DEMO_GUIDE_AUTHOR, parseDemoGuides, type DemoGuide } from './demo-guides';
import { SHOPS } from './demo-data';
import { hashPassword } from './password';
import { slugify } from './util';
import { allowDemoAddition } from './demo-seed-policy';
import { assertHanoiTravelGuideRelease, HANOI_TRAVEL_GUIDE_LINKS, HANOI_TRAVEL_GUIDE_MARKER } from './hanoi-travel-guide-release';

export const SOUTH_GUIDE_MARKER = 'demo_guides_20261224_south_v1';
export const SOUTH_GUIDE_SLUGS = ['mot-ngay-gom-lai-thieu-son-mai-tuong-binh-hiep','mang-thit-doc-kenh-thay-cai','dinh-yen-mot-ngay-xem-det-chieu'] as const;

export async function readDemoGuideFiles(files: string[]) {
  return combineDemoGuides(await Promise.all(files.map(async file => parseDemoGuides(JSON.parse(await readFile(file, 'utf8'))))));
}

const MAX_COVER_BYTES = 200_000;
/** Read only checked-in, slug-matched local image assets. No network or user-supplied paths. */
async function readCover(slug: string): Promise<Buffer> {
  const fail = () => new Error(`${slug}: ảnh bìa JPEG minh họa bị thiếu hoặc không hợp lệ (tối đa 200 KB). Không ghi bài nào.`);
  if (slug.length > 120 || !/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(slug)) throw fail();
  const file = join(process.cwd(), 'public', 'mau', 'demo-guides', `${slug}.jpg`);
  let bytes: Buffer;
  try {
    const stat = await lstat(file);
    if (!stat.isFile() || stat.size < 16 || stat.size > MAX_COVER_BYTES) throw fail();
    bytes = await readFile(file);
  } catch { throw fail(); }
  if (bytes.length < 16 || bytes.length > MAX_COVER_BYTES || bytes.readUInt16BE(0) !== 0xffd8 || bytes.readUInt16BE(bytes.length - 2) !== 0xffd9) throw fail();
  // Check a proper JPEG frame and scan header; reject marker-only files and invalid lengths.
  let i = 2, frame = false, scan = false;
  while (i < bytes.length - 2 && bytes[i] === 0xff) {
    while (bytes[i] === 0xff) i++;
    const marker = bytes[i++];
    if (i + 2 > bytes.length) break;
    const length = bytes.readUInt16BE(i);
    if (length < 2 || i + length > bytes.length) throw fail();
    if ([0xc0, 0xc1, 0xc2].includes(marker)) {
      if (length < 8 || bytes.readUInt16BE(i + 3) !== 900 || bytes.readUInt16BE(i + 5) !== 900) throw fail();
      frame = true;
    }
    if (marker === 0xda) { scan = length >= 6 && i + length < bytes.length - 2; break; }
    i += length;
  }
  if (!frame || !scan) throw fail();
  return bytes;
}

/** Add reviewed articles only to a verified seeded demo_4 fixture. Never updates or deletes pre-existing records. */
export async function seedDemoGuides(guides: DemoGuide[], options: { automatic?: boolean; southRelease?: boolean; hanoiTravelRelease?: boolean } = {}) {
  if (process.env.SEED_DEMO_GUIDES === '0') throw new Error('Đã tắt nạp bài mẫu (SEED_DEMO_GUIDES=0).');
  guides = parseDemoGuides(guides);
  if (options.southRelease && (!options.automatic || guides.length !== SOUTH_GUIDE_SLUGS.length || !SOUTH_GUIDE_SLUGS.every(slug => guides.some(g=>g.slug===slug)))) throw new Error('Bộ bài miền Nam phải gồm đúng ba bài đã duyệt.');
  if (options.hanoiTravelRelease) {
    if (!options.automatic || options.southRelease) throw new Error('Bộ bài Hà Nội chỉ dùng cho lần nạp tự động riêng.');
    assertHanoiTravelGuideRelease(guides);
  }
  if (options.automatic && !allowDemoAddition(process.env, 'SEED_DEMO_GUIDES')) return { inserted: [], skipped: guides.map(g => g.slug) };
  return db.transaction(async tx => {
    // Require existing demo data, so deleting demo premises cannot implicitly republish content.
    const [marker] = await tx.select({ key: settings.key }).from(settings).where(eq(settings.key, 'demo_4'));
    const canonical = SHOPS.map(s => slugify(s.name));
    const [sample] = await tx.select({ id: workshops.id }).from(workshops).where(and(eq(workshops.demo, true), inArray(workshops.slug, canonical))).limit(1);
    if (!marker || !sample) throw new Error('Không xác minh được bộ dữ liệu demo_4. Không tự nạp bài trên kho thật hoặc kho đã xóa mẫu.');
    // A source-only village may have been deleted/renamed by its owner or
    // regional imports deliberately disabled. Defer this complete new batch
    // without claiming the marker or recreating the profile.
    if (options.hanoiTravelRelease) {
      const [done] = await tx.select({ key: settings.key }).from(settings).where(eq(settings.key,HANOI_TRAVEL_GUIDE_MARKER));
      if (done) return { inserted: [], skipped: guides.map(g=>g.slug) };
      const required = guides.map(g=>g.village!);
      const known = new Map((await tx.select({ slug: villages.slug, name: villages.name, province: villages.province, craft: villages.craft }).from(villages).where(inArray(villages.slug,required)).for('share')).map(v=>[v.slug,v]));
      const missingVillages = guides.filter(g=>{
        const link = HANOI_TRAVEL_GUIDE_LINKS[g.slug as keyof typeof HANOI_TRAVEL_GUIDE_LINKS], v = known.get(link.village);
        return !v || v.name!==link.name || v.province!=='Hà Nội' || v.craft!==link.craft;
      }).map(g=>g.village!);
      if (missingVillages.length) return { inserted: [], skipped: guides.map(g=>g.slug), missingVillages };
    }
    // The automatic release is one-shot. Keep its marker in the same transaction as
    // all inserts, including the no-new-rows case; a failed import leaves no marker.
    // An owner may remove demo posts without subsequent builds restoring them.
    if (options.automatic) {
      const [first] = await tx.insert(settings).values({ key: options.hanoiTravelRelease ? HANOI_TRAVEL_GUIDE_MARKER : options.southRelease ? SOUTH_GUIDE_MARKER : 'demo_guides_20261224_v1', value: new Date().toISOString() }).onConflictDoNothing().returning();
      if (!first) return { inserted: [], skipped: guides.map(g => g.slug) };
    }
    const slugs = guides.flatMap(g => g.village ? [g.village] : []);
    const vs = new Map(slugs.length ? (await tx.select({ id: villages.id, slug: villages.slug }).from(villages).where(inArray(villages.slug, slugs))).map(v => [v.slug, v.id]) : []);
    for (const g of guides) if (g.village && !vs.has(g.village)) throw new Error(`${g.slug}: chưa có làng ${g.village}. Không ghi bài nào.`);
    const collision = await tx.select({ slug: posts.slug, title: posts.title, titleEn: posts.titleEn }).from(posts)
      .where(or(inArray(posts.slug, guides.map(g => g.slug)), inArray(posts.title, guides.map(g => g.title[0])), inArray(posts.titleEn, guides.map(g => g.title[1]))));
    const todo = guides.filter(g => !collision.some(p => p.slug === g.slug || p.title === g.title[0] || p.titleEn === g.title[1]));
    if (!todo.length) return { inserted: [], skipped: guides.map(g => g.slug) };
    const covers = new Map(await Promise.all(todo.map(async g => [g.slug, await readCover(g.slug)] as const)));
    let [author] = await tx.select().from(users).where(eq(users.email, DEMO_GUIDE_AUTHOR.email));
    if (author && (!author.demo || !author.locked || author.role !== 'user' || !author.guest || author.name !== DEMO_GUIDE_AUTHOR.name))
      throw new Error('Email ban biên tập thử đã được tài khoản khác dùng. Không ghi đè.');
    if (!author) {
      // No one can log in as this synthetic editorial author.
      [author] = await tx.insert(users).values({ ...DEMO_GUIDE_AUTHOR, passwordHash: await hashPassword(randomBytes(32).toString('hex')), locked: true, demo: true, guest: true }).onConflictDoNothing().returning();
      if (!author) throw new Error('Tài khoản đã được tạo ở lượt khác. Chạy lại để kiểm tra.');
    }
    const inserted = await tx.insert(posts).values(todo.map(g => ({
      slug: g.slug, kind: g.kind, authorId: author.id, villageId: g.village ? vs.get(g.village) : null, craft: g.craft,
      title: g.title[0], titleEn: g.title[1], excerpt: g.excerpt[0], excerptEn: g.excerpt[1], body: g.body[0], bodyEn: g.body[1], tags: g.tags,
      status: 'published' as const, demo: true, publishedAt: new Date(), featured: false,
    }))).onConflictDoNothing({ target: posts.slug }).returning({ id: posts.id, slug: posts.slug });
    // Only rows inserted by this transaction receive images, so a concurrent collision leaves no orphan cover.
    for (const row of inserted) {
      const bytes = covers.get(row.slug)!;
      const [cover] = await tx.insert(images).values({ ownerId: author.id, mime: 'image/jpeg', bytes, size: bytes.length, secret: false }).returning({ id: images.id });
      await tx.update(posts).set({ coverId: cover.id }).where(eq(posts.id, row.id));
    }
    return { inserted: inserted.map(r => r.slug), skipped: guides.filter(g => !inserted.some(r => r.slug === g.slug)).map(g => g.slug) };
  });
}
