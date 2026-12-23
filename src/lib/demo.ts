import 'server-only';
import { randomBytes, randomInt, randomUUID } from 'node:crypto';
import { readFile } from 'node:fs/promises';
import { join } from 'node:path';
import { and, eq, inArray, isNull, sql } from 'drizzle-orm';
import { artisans, db, images, inquiries, members, nfcTags, posts, passports, productImages, products, scans, subscriptions, users, villages, workshops, settings } from '@/db';
import { PLANS } from './format';
import { mediaPut } from './media';
import { SHOPS } from './demo-data';
import { VILLAGES } from './villages';
import { POSTS } from './demo-posts';
import { addEvent, issueBatch } from './passport';
import { hashPassword } from './password';
import { attachTag } from './tag';
import { code, Oops, slugify } from './util';

/** Thêm làng còn thiếu. Làng nào quản trị viên chưa sửa thì nhận thêm phần kể dài. */
export async function seedVillages() {
  const more = (now: unknown, next: unknown) => sql`case when starts_with(${next}, ${now}) then ${next} else ${now} end`;
  return (await db.insert(villages).values(VILLAGES.map(([name, province, craft, a, b, long, longEn]) => ({ slug: slugify(name), name, province, craft, about: `${a}\n\n${long}`, aboutEn: `${b}\n\n${longEn}` }))).onConflictDoUpdate({ target: villages.slug, set: { about: more(villages.about, sql`excluded.about`), aboutEn: more(villages.aboutEn, sql`excluded.about_en`) } }).returning({ id: villages.id })).length;
}
const file = (n: string) => readFile(join(process.cwd(), 'public', 'mau', n));
/** Đưa ảnh vào kho một lần, các món dùng chung thì lấy lại mã cũ. */
function shelf(ownerId: string | null) {
  const have = new Map<string, Promise<string>>();
  return (name: string) => {
    if (!have.has(name)) have.set(name, (async () => {
      const bytes = await file(name), id = randomUUID();
      await db.insert(images).values({ id, ownerId, mime: 'image/jpeg', bytes: (await mediaPut(id, bytes, 'image/jpeg')) ? null : bytes, size: bytes.length });
      return id;
    })());
    return have.get(name)!;
  };
}
export const ORIGINAL_EDITORIAL_MARKER = 'demo_original_editorials_v1';
export async function seedDemo() {
  if ((await db.select({ id: workshops.id }).from(workshops).where(eq(workshops.demo, true)).limit(1)).length) throw new Oops('Dữ liệu minh họa đã có. Xóa trước nếu muốn tạo lại.');
  await seedVillages();
  // Original factual editorial guides are a separate one-shot release: manual
  // demo reseeds must not recreate a removed guide or duplicate its media.
  const editorialSlugs = POSTS.filter(p=>!p.shop).map(p=>slugify(p.title[0]));
  const history = await db.select({key:settings.key,value:settings.value}).from(settings).where(inArray(settings.key,[ORIGINAL_EDITORIAL_MARKER,'demo_seeded','demo_4']));
  const priorEditorial = await db.select({id:posts.id}).from(posts).where(and(isNull(posts.authorId),isNull(posts.workshopId),inArray(posts.slug,editorialSlugs))).limit(1);
  const originalAlreadyReleased = priorEditorial.length>0 || history.some(x=>x.key===ORIGINAL_EDITORIAL_MARKER || x.key==='demo_seeded' || (x.key==='demo_4' && x.value==='recognized-manual-demo-v4'));
  const password = 'cham-' + code(6).toLowerCase(), passwordHash = await hashPassword(password), rnd = (n: number) => randomInt(n);
  const [owner] = await db.insert(users).values({ name: 'Nguyễn Thị Hiền', email: 'coso@cham.test', passwordHash, demo: true }).returning();
  const [buyer] = await db.insert(users).values({ name: 'Trần Minh Khoa', email: 'khach@cham.test', province: 'Hà Nội', passwordHash, demo: true }).returning();
  const [guest] = await db.insert(users).values({ name: 'Khách xem thử', email: 'xemthu@cham.test', passwordHash: await hashPassword(randomBytes(24).toString('hex')), demo: true, guest: true }).returning();
  const img = shelf(owner.id), desk = shelf(null), byName = new Map<string, { id: string; village: string | null }>(), day0 = Date.now(), cities = ['Hanoi', 'Hanoi', 'Da Nang', 'Ho Chi Minh City', 'Ho Chi Minh City', 'Hue', 'Hai Phong', 'Nha Trang'];
  let first = true, n = 0;
  for (const [si, d] of SHOPS.entries()) {
    const [v] = await db.select().from(villages).where(eq(villages.slug, d.village));
    const [w] = await db.insert(workshops).values({
      slug: slugify(d.name), name: d.name, ownerId: owner.id, villageId: v?.id, craft: d.craft, address: d.address, province: v?.province ?? 'Hà Nội', phone: '0900000000', founded: d.founded, coverId: await img(d.cover), gallery: await Promise.all(d.gallery.map(img)),
      tagline: d.tagline[0], taglineEn: d.tagline[1], about: d.about[0], aboutEn: d.about[1], heritage: d.heritage[0], heritageEn: d.heritage[1], hours: d.hours[0], hoursEn: d.hours[1], visits: true, visitNote: d.visit[0], visitNoteEn: d.visit[1],
      timeline: d.timeline.map(([year, vi, en]) => ({ year, vi, en })), status: 'approved', demo: true, createdAt: new Date(day0 - (60 - si) * 864e5),
    }).returning();
    byName.set(d.name, { id: w.id, village: v?.id ?? null });
    await db.insert(members).values([{ workshopId: w.id, userId: owner.id, role: 'owner' }, { workshopId: w.id, userId: guest.id, role: 'staff' }]);
    const plan = (['pro', 'pro', 'starter', 'pro', 'export'] as const)[si];
    await db.insert(subscriptions).values({ workshopId: w.id, plan, amount: PLANS[plan].price, ref: 'CHAM' + code(6), status: 'active', startsAt: new Date(day0 - 45 * 864e5), endsAt: new Date(day0 + 320 * 864e5) });
    const as = await db.insert(artisans).values(d.artisans.map((a) => ({ workshopId: w.id, name: a.name, title: a.title[0], titleEn: a.title[1], birthYear: a.birthYear, bio: a.bio[0], bioEn: a.bio[1] }))).returning();
    const made: string[] = [], crowd = Array.from({ length: 150 }, () => randomBytes(8).toString('hex')); // có người quét nhiều lần
    for (const [pi, p] of d.products.entries()) {
      const pics = await Promise.all(p.pics.map(img)), shots = await Promise.all(p.steps.map((s) => (s[2] ? img(s[2]) : undefined)));
      const [pr] = await db.insert(products).values({
        workshopId: w.id, artisanId: as[p.by ?? pi % as.length].id, slug: slugify(p.name[0]), craft: p.craft, name: p.name[0], nameEn: p.name[1], summary: p.summary[0], summaryEn: p.summary[1], story: p.story[0], storyEn: p.story[1], origin: p.origin[0], originEn: p.origin[1], pattern: p.pattern?.[0] ?? '', patternEn: p.pattern?.[1] ?? '', source: p.source[0], sourceEn: p.source[1],
        materials: p.materials[0], materialsEn: p.materials[1], technique: p.technique[0], techniqueEn: p.technique[1], dimensions: p.dimensions[0], dimensionsEn: p.dimensions[1], weight: p.weight, usage: p.usage[0], usageEn: p.usage[1], care: p.care[0], careEn: p.care[1], makingDays: p.days, ocop: p.ocop ?? null,
        steps: p.steps.map(([t, x], i) => ({ title: t[0], detail: x[0], ...(shots[i] ? { image: shots[i] } : {}) })), stepsEn: p.steps.map(([t, x]) => ({ title: t[1], detail: x[1] })), status: p.pending ? 'pending' : 'active', submittedAt: new Date(), publishedAt: p.pending ? null : new Date(day0 - (50 - n) * 864e5), createdAt: new Date(day0 - (50 - n++) * 864e5),
      }).returning();
      made.push(pr.id);
      await db.insert(productImages).values(pics.map((imageId, position) => ({ productId: pr.id, imageId, position })));
      if (p.pending) continue; // để lại một món cho quản trị viên thử duyệt
      const born = day0 - (44 - Math.floor(n / 2)) * 864e5; // cấp hộ chiếu trước khi có lượt quét
      const b = await issueBatch({ workshopId: w.id, productId: pr.id, quantity: 12, madeOn: new Date(born - 3 * 864e5).toISOString().slice(0, 10), note: 'Lô đầu', userId: owner.id, at: new Date(born) });
      const pp = await db.select().from(passports).where(eq(passports.batchId, b.id)).orderBy(passports.serial);
      await db.insert(scans).values(Array.from({ length: 30 + rnd(40) }, () => rnd(12)).map((k) => ({ passportId: pp[k].id, workshopId: w.id, via: rnd(4) ? 'qr' as const : 'nfc' as const, testActivity: true, visitor: crowd[rnd(crowd.length)], city: cities[(k + si) % cities.length], country: 'VN', createdAt: new Date(day0 - Math.floor(Math.pow(Math.random(), 1.4) * 30 * 864e5)) })));
      // Chiếc số 1 và 2 đã có chủ, để thấy hành trình đổi chủ.
      await db.transaction(async (tx) => { await tx.update(passports).set({ ownerId: buyer.id, claimedAt: new Date(day0 - 20 * 864e5) }).where(eq(passports.id, pp[1].id)); await addEvent(tx, pp[1], 'claimed', '', buyer.id, new Date(day0 - 20 * 864e5)); });
      if (first) {
        first = false;
        const u = 'FF' + randomBytes(6).toString('hex').toUpperCase();
        await db.insert(nfcTags).values({ uid: u, workshopId: w.id, virtual: true });
        await db.transaction((tx) => attachTag(tx, { uid: u, passport: pp[0], workshopId: w.id, userId: owner.id }));
      }
    }
    await db.insert(inquiries).values(d.qa.map(([i, message, reply, name], k) => ({ workshopId: w.id, productId: made[i], kind: 'question' as const, name, message, reply, shown: true, status: 'answered' as const, createdAt: new Date(day0 - (9 - k) * 864e5), answeredAt: new Date(day0 - (8 - k) * 864e5) })));
    if (si === 0) await db.insert(inquiries).values([{ workshopId: w.id, kind: 'visit' as const, name: 'Lớp 7A2', contact: 'xemthu@cham.test', message: 'Lớp em có 24 bạn muốn đến xem làm gốm và nặn thử ạ.', visitOn: new Date(day0 + 9 * 864e5).toISOString().slice(0, 10), people: 24 }, { workshopId: w.id, productId: made[0], kind: 'question' as const, name: 'Thu', contact: 'xemthu@cham.test', message: 'Bình này có cỡ nhỏ hơn để bàn làm việc không ạ?' }]);
  }
  const vs = new Map((await db.select({ id: villages.id, slug: villages.slug }).from(villages)).map((x) => [x.slug, x.id]));
  // Bài của ban biên tập không phải dữ liệu minh họa: xóa dữ liệu minh họa thì bài vẫn còn.
  // Preserve previously published editorial guides on reseed; existing slugs win.
  for (const p of POSTS) {
    const slug = slugify(p.title[0]);
    if (!p.shop && originalAlreadyReleased) continue;
    // Check collisions before resolving any image files or creating media.
    if ((await db.select({id:posts.id}).from(posts).where(eq(posts.slug,slug)).limit(1)).length) continue;
    const w = p.shop ? byName.get(p.shop) : null, pic = w ? img : desk, at = new Date(day0 - p.ago * 864e5);
    // Trong thân bài, ảnh ghi bằng tên tệp, đổi sang mã ảnh thật.
    const body = await Promise.all(p.body.map(async (b) => { let x = b; for (const m of b.matchAll(/\]\(([\w-]+\.jpg)\)/g)) x = x.replaceAll(`](${m[1]})`, `](${await pic(m[1])})`); return x; }));
    await db.insert(posts).values({ slug, kind: p.kind, craft: p.craft, workshopId: w?.id ?? null, authorId: w ? owner.id : null, villageId: p.village ? vs.get(p.village) ?? null : null, title: p.title[0], titleEn: p.title[1], excerpt: p.excerpt[0], excerptEn: p.excerpt[1], body: body[0], bodyEn: body[1], coverId: await pic(p.cover), tags: p.tags, status: 'published', featured: !!p.featured, views: 0, demo: !!w, publishedAt: at, createdAt: at, updatedAt: at }).onConflictDoNothing();
  }
  await db.insert(settings).values({key:ORIGINAL_EDITORIAL_MARKER,value:new Date().toISOString()}).onConflictDoNothing();
  return password;
}
