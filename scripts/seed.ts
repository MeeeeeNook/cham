// Nạp danh sách làng nghề, và dữ liệu minh họa đúng một lần khi SEED_DEMO=1.
import { and, eq, inArray } from 'drizzle-orm';
import { db, dbUrl, settings, workshops } from '@/db';
import { seedDemo, seedVillages } from '@/lib/demo';
import { seedDemoExpansion } from '@/lib/demo-expansion';
import { seedDemoShopSupplement } from '@/lib/demo-shop-supplement-import';
import { readDemoGuideFiles, seedDemoGuides } from '@/lib/demo-guides-import';
import { join } from 'node:path';
import { SHOPS } from '@/lib/demo-data';
import { recognizeManualDemo } from '@/lib/demo-legacy';
import { repairDemoProductSafety } from '@/lib/demo-product-safety';
import { applyLegacyEditorialCorrections } from '@/lib/demo-legacy-editorial-corrections';
import { applyEditorialCorrections } from '@/lib/demo-editorial-corrections';
import { seedDemoCommunity } from '@/lib/demo-community-import';
import { allowDemoAddition } from '@/lib/demo-seed-policy';
import { seedRegionalVillages } from '@/lib/regional-villages';
import { seedHanoiHeritageVillages } from '@/lib/hanoi-heritage-villages';
import { slugify } from '@/lib/util';

async function once(key: string, run: () => Promise<unknown>, say: string) {
  const [mark] = await db.insert(settings).values({ key, value: new Date().toISOString() }).onConflictDoNothing().returning();
  if (!mark) return;
  try { await run(); console.log(say); } catch (e) { await db.delete(settings).where(eq(settings.key, key)); throw e; }
}
async function seedCatalogDemoThumbs(){
  // Optional optimization, never a reason for build failure. Dynamic import
  // keeps native image conversion out of installations without this demo hook.
  if(process.env.VERCEL_ENV==='preview'||process.env.SEED_DEMO_THUMBNAILS==='0'||process.env.CHAM_CARD_THUMBNAILS==='0')return;
  try {
    const {seedDemoCatalogThumbnails}=await import('@/lib/precompute-thumbnails');
    const r=await seedDemoCatalogThumbnails();
    if(r?.examined)console.log(`[ảnh thu nhỏ minh họa] Đã tạo ${r.inserted} ảnh; xem trước ${r.examined}, giữ nguyên ảnh gốc.`);
  }catch{console.warn('[ảnh thu nhỏ minh họa] Chưa tạo được ảnh thu nhỏ; giữ nguyên ảnh gốc.');}
}
async function seedApprovedSupplement(){
  const r=await seedDemoShopSupplement();
  if(r.status==='inserted')console.log('[bổ sung minh họa] Đã thêm 5 ý tưởng sản phẩm và 5 bài do CHẠM biên soạn.');
  else if(r.status==='deferred')console.warn('[bổ sung minh họa] Chưa nạp; phạm vi mục tiêu không còn khớp.');
}
async function main() {
  if (!dbUrl()) return;
  await once('villages_3', seedVillages, '[làng nghề] Đã cập nhật danh sách.');
  if (process.env.SEED_REGIONAL_VILLAGES !== '0' && (process.env.VERCEL_ENV !== 'preview' || process.env.SEED_REGIONAL_VILLAGES === '1')) await once('villages_regional_1', seedRegionalVillages, '[làng nghề] Đã kiểm tra các làng nghề miền Trung và miền Nam; chỉ thêm hồ sơ mới.');
  const hanoiAdded = await seedHanoiHeritageVillages();
  if (hanoiAdded) console.log(`[làng nghề] Đã thêm ${hanoiAdded} hồ sơ di sản Hà Nội có nguồn kiểm chứng.`);
  const baseSlugs = SHOPS.map(s => slugify(s.name));
  const base = await db.select({ id: workshops.id }).from(workshops).where(and(eq(workshops.demo, true), inArray(workshops.slug, baseSlugs))).limit(1);
  const [marker] = await db.select().from(settings).where(eq(settings.key, 'demo_4'));
  const [old] = await db.select().from(settings).where(eq(settings.key, 'demo_seeded'));
  const expansion = allowDemoAddition(process.env, 'SEED_DEMO_EXPANSION'), guides = allowDemoAddition(process.env, 'SEED_DEMO_GUIDES'), community = allowDemoAddition(process.env, 'SEED_DEMO_COMMUNITY'), corrections = allowDemoAddition(process.env, 'SEED_DEMO_EDITORIAL_CORRECTIONS'), legacyCorrections = allowDemoAddition(process.env, 'SEED_DEMO_LEGACY_EDITORIAL_CORRECTIONS');
  const [anyDemo] = await db.select({ id: workshops.id }).from(workshops).where(eq(workshops.demo, true)).limit(1);
  // Existing demo: only additive changes. A missing legacy marker must never
  // trigger a destructive wipe/reset. Auto-expand a verified demo_4 environment.
  if (anyDemo) {
    let verified = !!marker;
    if (!verified && !old && (expansion || guides || community || corrections || legacyCorrections) && process.env.VERCEL_ENV !== 'preview') verified = await recognizeManualDemo();
    if (expansion && base.length && verified && await seedDemoExpansion()) console.log('[minh họa] Đã thêm 5 xưởng, 10 món và 20 hồ sơ minh họa.');
    // Nạp bài chỉ cho dữ liệu demo_4 đã có sẵn, hoặc mẫu thủ công gốc được nhận diện chính xác.
    // Không dùng CLI import có chế độ ghi trực tiếp; cùng hàm với các kiểm tra khóa riêng.
    if (base.length && verified && guides) {
      const files = ['travel.json', 'consumer.json', 'consumer-extra.json', 'diy.json'].map(f => join(process.cwd(), 'docs', 'demo-guides', f));
      const result = await seedDemoGuides(await readDemoGuideFiles(files), { automatic: true });
      console.log(`[bài minh họa] Đã thêm ${result.inserted.length} bài, bỏ qua ${result.skipped.length} bài trùng.`);
      const south = await seedDemoGuides(await readDemoGuideFiles([join(process.cwd(), 'docs', 'demo-guides', 'south.json')]), { automatic: true, southRelease: true });
      console.log(`[bài miền Nam minh họa] Đã thêm ${south.inserted.length} bài, bỏ qua ${south.skipped.length} bài.`);
      const hanoi = await seedDemoGuides(await readDemoGuideFiles([join(process.cwd(), 'docs', 'demo-guides', 'hanoi-travel.json')]), { automatic: true, hanoiTravelRelease: true });
      if (hanoi.missingVillages?.length) console.log(`[bài Hà Nội minh họa] Chờ hồ sơ làng khớp: ${hanoi.missingVillages.join(', ')}. Không ghi bài nào.`);
      else console.log(`[bài Hà Nội minh họa] Đã thêm ${hanoi.inserted.length} bài, bỏ qua ${hanoi.skipped.length} bài.`);
    }
    if (base.length && verified && community) {
      const r = await seedDemoCommunity();
      console.log(`[cộng đồng minh họa] Đã thêm ${r.inserted.length} bài, bỏ qua ${r.skipped.length} bài.`);
    }
    if (base.length && verified && corrections) {
      const r=await applyEditorialCorrections();
      console.log(`[đính chính biên tập] Đã cập nhật ${r.updated.length} bài, bỏ qua ${r.skipped.length} bài không khớp hoặc đã cập nhật.`);
    }
    if (base.length && verified && legacyCorrections) {
      const r=await applyLegacyEditorialCorrections();
      console.log(`[đính chính biên tập cũ] Đã cập nhật ${r.updated.length} bài, bỏ qua ${r.skipped.length} bài không khớp hoặc đã cập nhật.`);
    }
    if(base.length && verified) { const safe=await repairDemoProductSafety(); console.log("[an toàn mẫu]", safe.updated.length, "sản phẩm;", safe.answers.length, "câu trả lời;", safe.skipped.length, "không khớp."); await seedApprovedSupplement(); await seedCatalogDemoThumbs(); }
    return;
  }
  // Do not revive a removed demo, and do not create demo data by default on
  // a non-demo installation. Fresh local demos still support explicit seeding.
  if (old || marker || process.env.SEED_DEMO !== '1') return;
  await once('demo_4', async () => { await seedDemo(); await db.insert(settings).values({ key: 'demo_seeded', value: 'v4' }).onConflictDoNothing(); }, '[minh họa] Đã nạp năm xưởng, 22 món và bài viết.');
  if (community) {
    const r = await seedDemoCommunity();
    console.log(`[cộng đồng minh họa] Đã thêm ${r.inserted.length} bài, bỏ qua ${r.skipped.length} bài.`);
  }
  if (expansion && await seedDemoExpansion()) console.log('[minh họa] Đã thêm 5 xưởng, 10 món và 20 hồ sơ minh họa.');
  if(expansion)await seedApprovedSupplement();
  await seedCatalogDemoThumbs();
}
main().then(() => process.exit(0), (e) => { console.error('[nạp dữ liệu]', e); process.exit(1); });
