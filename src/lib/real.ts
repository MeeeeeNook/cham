import 'server-only';
import { createHash, randomUUID } from 'node:crypto';
import { readFile } from 'node:fs/promises';
import { join } from 'node:path';
import { and, asc, eq, inArray, or, sql } from 'drizzle-orm';
import { artisans, batches, db, images, inquiries, posts, productImages, products, users, workshops, type Credit } from '@/db';
import { SHOPS } from './demo-data';
import { mediaPut } from './media';
import { MOVED } from './moved';
import { PHOTOS } from './real-photos';
import { REAL_POSTS } from './real-posts';
import { REAL } from './real-shops';
import { slugify } from './util';

/** Những ô chữ của 17 món đầu từng bị đổi thành lời ghi “mẫu minh họa”. Còn đúng câu đó thì trả lại lời gốc, đã sửa khác thì để yên. */
const BACK: [string, 'usage' | 'care' | 'story' | 'origin' | 'pattern', string][] = [
  ['binh-gom-men-lam-ve-sen', 'usage', 'a37e6300'],
  ['binh-gom-men-lam-ve-sen', 'care', '4fdc7532'],
  ['bo-am-tra-men-lam', 'story', 'd167dca8'],
  ['bo-am-tra-men-lam', 'usage', '9264793b'],
  ['bo-am-tra-men-lam', 'care', '4fdc7532'],
  ['dia-treo-song-ngu', 'usage', 'e0327980'],
  ['dia-treo-song-ngu', 'care', '4fdc7532'],
  ['bo-bat-com-men-ngoc', 'story', '7ee6f2e5'],
  ['bo-bat-com-men-ngoc', 'usage', '9264793b'],
  ['bo-bat-com-men-ngoc', 'care', '4fdc7532'],
  ['bo-bat-tre-cuon-son-mau', 'origin', '5043ac63'],
  ['bo-bat-tre-cuon-son-mau', 'usage', '9264793b'],
  ['bo-bat-tre-cuon-son-mau', 'care', '4fdc7532'],
  ['hop-son-mai-can-trung', 'usage', '7c6a8c3e'],
  ['hop-son-mai-can-trung', 'care', 'c68ac3da'],
  ['khay-son-mai-sen-vang', 'usage', 'f307a83e'],
  ['khay-son-mai-sen-vang', 'care', '4fdc7532'],
  ['am-dong-do-go-tay', 'story', 'd14f0931'],
  ['am-dong-do-go-tay', 'usage', '5591851c'],
  ['am-dong-do-go-tay', 'care', '4fdc7532'],
  ['mam-dong-cham-mat-trong', 'usage', '33847a54'],
  ['mam-dong-cham-mat-trong', 'care', 'b3272096'],
  ['chao-den-tre-tha-tran', 'story', '1cad00ef'],
  ['chao-den-tre-tha-tran', 'usage', 'ae7377c9'],
  ['chao-den-tre-tha-tran', 'care', 'ab42f295'],
  ['bo-lot-coc-may', 'usage', '4aeba382'],
  ['doi-chan-nen-dong', 'story', '8ca8c564'],
  ['doi-chan-nen-dong', 'usage', 'fdc69341'],
  ['doi-chan-nen-dong', 'care', '4fdc7532'],
  ['gio-may-dan-tay', 'pattern', '280b4c37'],
  ['gio-may-dan-tay', 'usage', '379430a6'],
  ['gio-may-dan-tay', 'care', '821c0873'],
  ['khan-choang-dui-nhuom-cham', 'care', 'fe9dc106'],
  ['lua-van-chu-tho-xap-may-ao-dai', 'usage', '12671ff3'],
  ['khay-may-tron-dan-xoay', 'usage', '15bb4483'],
];
const NHAN = /\s*[([](?:thử|bản thử|minh họa|demo|minh họa \/ demo)[)\]]/gi;
const DAU = /^\s*(?:\[[^\]]*(?:demo|minh họa)[^\]]*\]|Câu hỏi minh họa:)\s*/i;
const BUYERS = ['Minh An', 'Thảo Mai', 'Hà Linh', 'Quang Sơn', 'Ngọc Vân', 'Gia Hân', 'Đức Bình', 'Phương Nam', 'Thanh Hà', 'Lan Chi', 'Bảo Vy', 'Hồng Lam', 'Tuệ Minh', 'Hải Yến', 'Khánh An'];
const SELLERS = ['Lê An', 'Hoàng Mây', 'Phan Bình', 'Mai Thư', 'Bùi Linh'];
/** Tên tài khoản dựng sẵn: bỏ nhãn, thay số thứ tự bằng tên gọi. */
const plain = (n: string) => {
  const b = /^Khách thử CHẠM (\d+)/i.exec(n), s = /^Nhà bán thử CHẠM (\d+)/i.exec(n);
  return (b && BUYERS[+b[1] - 1]) || (s && SELLERS[+s[1] - 1]) || (/^CHẠM \(demo\)$/i.test(n) ? 'Ban biên tập CHẠM' : n === 'Khách thử' ? 'Khách' : n.replace(NHAN, '').trim()) || n;
};
const sha = (s: string) => createHash('sha1').update(s).digest('hex').slice(0, 8);

/** Ảnh thật cho sáu xưởng bổ sung, gỡ nhãn “thử”, “minh họa”, “demo” trong nội dung. Hộ chiếu đã cấp giữ nguyên. */
export async function polishShops() {
  const have = new Map<string, Promise<string>>();
  const pic = (n: string, owner: string | null) => {
    if (!have.has(n)) have.set(n, (async () => {
      const bytes = await readFile(join(process.cwd(), 'public', 'that', n)), id = randomUUID(), credit: Credit = PHOTOS[n];
      if (!credit) throw new Error('Ảnh chưa ghi nguồn: ' + n);
      await db.insert(images).values({ id, ownerId: owner, mime: 'image/jpeg', bytes: (await mediaPut(id, bytes, 'image/jpeg')) ? null : bytes, size: bytes.length, credit });
      return id;
    })());
    return have.get(n)!;
  };
  const old = (k: keyof typeof MOVED, slug: string) => [slug, ...MOVED[k].filter(([, b]) => b === slug).map(([a]) => a)];
  for (const s of REAL) {
    const [w] = await db.select().from(workshops).where(inArray(workshops.slug, old('nha-ban', s.slug)));
    if (!w) continue;
    const gallery = await Promise.all([...new Set(s.gallery)].map((n) => pic(n, w.ownerId))), coverId = await pic(s.cover, w.ownerId);
    await db.update(workshops).set({
      slug: s.slug, name: s.name, address: s.address, tagline: s.tagline[0], taglineEn: s.tagline[1], about: s.about[0], aboutEn: s.about[1], heritage: s.heritage[0], heritageEn: s.heritage[1], hours: s.hours[0], hoursEn: s.hours[1],
      visitNote: s.visit[0], visitNoteEn: s.visit[1], coverId, gallery, demo: true,
    }).where(eq(workshops.id, w.id));
    const [a] = await db.select({ id: artisans.id }).from(artisans).where(eq(artisans.workshopId, w.id)).orderBy(asc(artisans.createdAt)).limit(1);
    if (a) await db.update(artisans).set({ name: s.artisan.name, title: s.artisan.title[0], titleEn: s.artisan.title[1], bio: s.artisan.bio[0], bioEn: s.artisan.bio[1] }).where(eq(artisans.id, a.id));
    for (const p of s.products) {
      const [r] = await db.select({ id: products.id }).from(products).where(and(eq(products.workshopId, w.id), inArray(products.slug, old('san-pham', p.slug))));
      if (!r) continue;
      const ids = await Promise.all(p.pics.map((n) => pic(n, w.ownerId)));
      await db.transaction(async (tx) => {
        await tx.update(products).set({
          slug: p.slug, name: p.name[0], nameEn: p.name[1], summary: p.summary[0], summaryEn: p.summary[1], story: p.story[0], storyEn: p.story[1], origin: p.origin[0], originEn: p.origin[1], pattern: p.pattern[0], patternEn: p.pattern[1], source: p.source[0], sourceEn: p.source[1],
          materials: p.materials[0], materialsEn: p.materials[1], technique: p.technique[0], techniqueEn: p.technique[1], dimensions: p.dimensions[0], dimensionsEn: p.dimensions[1], weight: p.weight, usage: p.usage[0], usageEn: p.usage[1], care: p.care[0], careEn: p.care[1], makingDays: p.days,
          steps: p.steps.map(([t, x]) => ({ title: t[0], detail: x[0] })), stepsEn: p.steps.map(([t, x]) => ({ title: t[1], detail: x[1] })), updatedAt: new Date(),
        }).where(eq(products.id, r.id));
        await tx.delete(productImages).where(eq(productImages.productId, r.id));
        await tx.insert(productImages).values(ids.map((imageId, position) => ({ productId: r.id, imageId, position })));
        // Câu hỏi dựng sẵn của món này viết lại theo món mới; câu của khách thật không có nhãn nên không bị động tới.
        const qs = await tx.select({ id: inquiries.id, m: inquiries.message }).from(inquiries).where(eq(inquiries.productId, r.id)).orderBy(asc(inquiries.createdAt));
        const mine = qs.filter((q) => DAU.test(q.m) || /câu hỏi thử/i.test(q.m));
        for (const [i, q] of mine.entries()) if (p.qa && i === 0) await tx.update(inquiries).set({ message: p.qa[0], reply: p.qa[1] }).where(eq(inquiries.id, q.id)); else await tx.update(inquiries).set({ shown: false }).where(eq(inquiries.id, q.id));
      });
    }
  }
  for (const p of REAL_POSTS) {
    const [r] = await db.select({ id: posts.id, by: workshops.ownerId }).from(posts).leftJoin(workshops, eq(workshops.id, posts.workshopId)).where(eq(posts.slug, p.slug));
    if (r) await db.update(posts).set({ title: p.title[0], titleEn: p.title[1], excerpt: p.excerpt[0], excerptEn: p.excerpt[1], body: p.body[0], bodyEn: p.body[1], coverId: await pic(p.cover, r.by), updatedAt: new Date() }).where(eq(posts.id, r.id));
  }
  for (const [a, b] of MOVED.bai) if (!(await db.select({ id: posts.id }).from(posts).where(eq(posts.slug, b))).length) await db.update(posts).set({ slug: b }).where(eq(posts.slug, a));

  // 22 món đầu: trả lại lời gốc ở những chỗ bị thay bằng câu “mẫu minh họa, chưa có sản phẩm thật”.
  for (const s of SHOPS) for (const p of s.products) {
    const slug = slugify(p.name[0]), mine = BACK.filter(([k]) => k === slug), [r] = await db.select().from(products).where(eq(products.slug, slug));
    if (!r) continue;
    const set = Object.fromEntries(mine.filter(([, f, h]) => sha(r[f]) === h).flatMap(([, f]) => { const v = p[f] ?? ['', '']; return [[f, v[0]], [f + 'En', v[1]]]; }));
    if (Object.keys(set).length) await db.update(products).set(set).where(eq(products.id, r.id));
  }
  for (const s of SHOPS) {
    const [w] = await db.select({ id: workshops.id }).from(workshops).where(and(eq(workshops.slug, slugify(s.name)), eq(workshops.demo, true)));
    if (w) for (const [, q, a] of s.qa) await db.update(inquiries).set({ reply: a }).where(and(eq(inquiries.workshopId, w.id), eq(inquiries.message, q), sql`${inquiries.reply} ~* '(minh họa|illustrative|chưa thử|chưa kiểm|hộp mẫu|concept|untested|no physical|not (?:been )?tested)'`));
  }
  // Nhãn còn sót ở tên người, câu hỏi, ghi chú lô và bài viết.
  for (const u of await db.select({ id: users.id, name: users.name }).from(users).where(or(eq(users.demo, true), sql`${users.name} ~* '\\((demo|thử|minh họa)'`))) if (plain(u.name) !== u.name) await db.update(users).set({ name: plain(u.name) }).where(eq(users.id, u.id));
  for (const q of await db.select({ id: inquiries.id, name: inquiries.name, m: inquiries.message, r: inquiries.reply }).from(inquiries)) {
    const set = { name: plain(q.name), message: q.m.replace(DAU, ''), reply: q.r.replace(DAU, '') };
    if (set.name !== q.name || set.message !== q.m || set.reply !== q.r) await db.update(inquiries).set(set).where(eq(inquiries.id, q.id));
  }
  for (const a of await db.select({ id: artisans.id, name: artisans.name }).from(artisans)) if (a.name.replace(NHAN, '') !== a.name) await db.update(artisans).set({ name: a.name.replace(NHAN, '').trim() }).where(eq(artisans.id, a.id));
  await db.update(batches).set({ note: 'Lô đầu' }).where(sql`${batches.note} ~* '(qa demo|lô thử)'`);
  await db.update(posts).set({ body: sql`replace(${posts.body}, '[Thử mã minh họa](/tem-mau), không dùng để xác nhận hàng thật.', '[Quét thử một tem](/tem-mau) cho quen tay.')`, bodyEn: sql`replace(${posts.bodyEn}, '[Try an illustrative code](/tem-mau), not for authenticating real objects.', '[Try scanning one here](/tem-mau).')` }).where(eq(posts.slug, 'doc-tem-cham-so-nao-la-gi'));
}
