import 'server-only';
import { randomBytes, randomUUID } from 'node:crypto';
import { readFile } from 'node:fs/promises';
import { join } from 'node:path';
import { eq } from 'drizzle-orm';
import { artisans, db, images, members, productImages, products, settings, users, villages, workshops } from '@/db';
import { hashPassword } from './password';
import { SAMPLE_SHOPS } from './demo-expansion-data';

/**
 * Add explicitly fictional catalog/profile records without resetting existing
 * demo data or modifying any real accounts. A single internal marker and
 * everything it describes commit together. Collision -> rollback, not overwrite.
 */
export async function seedDemoExpansion() {
  // Do not create accounts with known passwords. The profiles are illustrations only.
  const passwordHash = await hashPassword(randomBytes(32).toString('hex'));
  return db.transaction(async (tx) => {
    const [marker] = await tx.insert(settings).values({ key: 'demo_expansion_v1', value: new Date().toISOString() }).onConflictDoNothing().returning();
    if (!marker) return false;
    // Adopt only one of our pre-agreed exact QA identities: exact email, exact
    // name, ordinary user role. Preserve an existing password, lock and all
    // other fields. Any conflicting identity aborts the entire transaction.
    const demoUser = async (email: string, name: string, alias: string, province?: string) => {
      const [existing] = await tx.select().from(users).where(eq(users.email,email)).limit(1);
      if (existing) {
        if (existing.role !== 'user' || ![name, alias].includes(existing.name)) throw new Error('Unmatched demo identity: ' + email);
        if (!existing.demo) await tx.update(users).set({ demo: true }).where(eq(users.id, existing.id));
        return existing;
      }
      const [created] = await tx.insert(users).values({ name, email, passwordHash, locked: true, demo: true, province }).returning();
      return created;
    };
    const [base] = await tx.select({ id: workshops.id }).from(workshops).where(eq(workshops.demo, true)).limit(1);
    if (!base) throw new Error('Expansion requires existing demo data; not reviving removed fixtures.');
    for (const [i, shop] of SAMPLE_SHOPS.entries()) {
      const [v] = await tx.select().from(villages).where(eq(villages.slug, shop.village)).limit(1);
      if (!v) throw new Error('Missing village for demo shop: ' + shop.village);
      const n = String(i+1).padStart(2,'0');
      const owner = await demoUser('qa-dot-seller-'+n+'@example.invalid',shop.owner+' (demo)','Nhà bán thử CHẠM '+n+' (demo)',shop.province);
      const pictures = await Promise.all(shop.products.map(async (_, j) => {
        const bytes = await readFile(join(process.cwd(), 'public', 'mau', 'demo-expansion', 'product-' + i + '-' + j + '.jpg'));
        const id = randomUUID();
        // Keep small original illustrations inside this transaction. Never call external storage.
        await tx.insert(images).values({ id, ownerId: owner.id, mime: 'image/jpeg', bytes, size: bytes.length });
        return id;
      }));
      const [w] = await tx.insert(workshops).values({
        slug: 'dot-demo-' + shop.slug, name: shop.name + ' (minh họa / demo)', ownerId: owner.id, villageId: v.id, craft: shop.craft, province: shop.province, address: 'Không có địa chỉ thực / Fictional workshop', phone: '', visits: false,
        tagline: shop.tagline[0], taglineEn: shop.tagline[1], about: 'Xưởng và nhân vật hư cấu để trình diễn CHẠM; ảnh là minh họa. Không phải cơ sở kinh doanh thật.\n\n'+shop.about[0], aboutEn: 'Fictional studio and people for the CHẠM demonstration. Images are illustrations. Not a real business.\n\n'+shop.about[1],
        hours: 'Không mở cửa đón khách (minh họa)', hoursEn: 'Not open to visitors (demo)', heritage: 'Hồ sơ minh họa, không xác nhận nguồn gốc của sản phẩm thật.', heritageEn: 'Demo profile; no real product provenance is asserted.',
        visitNote: 'Không nhận lịch hẹn.', visitNoteEn: 'No appointments.', coverId: pictures[0], gallery: pictures, status: 'approved', demo: true,
      }).returning();
      await tx.insert(members).values({ workshopId: w.id, userId: owner.id, role: 'owner' });
      const [a] = await tx.insert(artisans).values({
        workshopId: w.id, name: shop.artist + ' (minh họa / demo)', title: shop.skill[0], titleEn: shop.skill[1], bio: 'Nhân vật hư cấu trong xưởng minh họa. Công việc mô tả là một kịch bản thiết kế, không phải tiểu sử của người thật.', bioEn: 'Fictional character in an illustrative workshop. The described work is a design scenario, not a real person’s biography.',
      }).returning();
      for (const [j, p] of shop.products.entries()) {
        const [pr] = await tx.insert(products).values({
          workshopId: w.id, artisanId: a.id, slug: 'dot-demo-' + shop.slug + '-' + (j + 1), craft: shop.craft,
          name: p.name[0] + ' (minh họa)', nameEn: p.name[1] + ' (demo)', summary: p.summary[0], summaryEn: p.summary[1],
          story: p.story[0], storyEn: p.story[1], origin: 'Thiết kế giả lập lấy cảm hứng từ nghề ghi trên hồ sơ làng. Chưa xác nhận xuất xứ của hiện vật.', originEn: 'Fictional design inspired by the craft on the village profile. No physical object has verified provenance.',
          source: 'Chưa xác định; mẫu thiết kế minh họa.', sourceEn: 'Unspecified; illustrative design only.', pattern: p.pattern[0], patternEn: p.pattern[1],
          materials: p.materials[0], materialsEn: p.materials[1], technique: p.steps.map(s=>s[0][0]).join(', ') + ' (giả lập)', techniqueEn: p.steps.map(s=>s[0][1]).join(', ') + ' (concept)',
          dimensions: p.dimensions[0], dimensionsEn: p.dimensions[1], weight: p.weight + ' (ước tính / estimate)', makingDays: p.days, usage: p.usage[0], usageEn: p.usage[1], care: p.care[0], careEn: p.care[1],
          steps: p.steps.map(([title, detail])=>({title: title[0], detail: detail[0]})), stepsEn: p.steps.map(([title, detail])=>({title: title[1], detail: detail[1]})),
          ocop: null, status: 'active', publishedAt: new Date(), submittedAt: new Date(), forSale: false,
        }).returning();
        await tx.insert(productImages).values({ productId: pr.id, imageId: pictures[j], position: 0 });
      }
    }
    const buyers = ['Minh An','Thảo Mai','Hà Linh','Quang Sơn','Ngọc Vân','Gia Hân','Đức Bình','Phương Nam','Thanh Hà','Lan Chi','Bảo Vy','Hồng Lam','Tuệ Minh','Hải Yến','Khánh An'];
    for (const [i,name] of buyers.entries()) {
      const n=String(i+1).padStart(2,'0');
      await demoUser('qa-dot-buyer-'+n+'@example.invalid',name+' (demo)','Khách thử CHẠM '+n+' (demo)');
    }
    return true;
  });
}
