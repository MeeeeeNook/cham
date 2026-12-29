// Nạp danh sách làng nghề, và dữ liệu minh họa đúng một lần khi SEED_DEMO=1.
import { and, eq, isNull } from 'drizzle-orm';
import { audits, db, dbUrl, passports, products, settings, stockMoves, workshops } from '@/db';
import { seedDemo, seedVillages, wipeDemo } from '@/lib/demo';
import { polishShops } from '@/lib/real';

async function once(key: string, run: () => Promise<unknown>, say: string) {
  const [mark] = await db.insert(settings).values({ key, value: new Date().toISOString() }).onConflictDoNothing().returning();
  if (!mark) return;
  try { await run(); console.log(say); } catch (e) { await db.delete(settings).where(eq(settings.key, key)); throw e; }
}
const cap = (x: string) => x.charAt(0).toLocaleUpperCase('vi') + x.slice(1);
/** Bỏ chữ “Thiết kế” ở đầu tên sản phẩm, cả tên tiếng Anh. Đường dẫn và hộ chiếu đã cấp giữ nguyên. */
async function dropDesign() {
  const rows = await db.select({ id: products.id, name: products.name, en: products.nameEn }).from(products);
  for (const r of rows) {
    const name = cap(r.name.normalize('NFC').replace(/^\s*(?:bản |mẫu )?thiết kế\s*(?:cho |của )?[:\-–]?\s*/i, '')) || r.name;
    if (name === r.name) continue; // tên tiếng Việt không có chữ Thiết kế thì để yên
    const en = cap(r.en.replace(/^\s*(?:concept )?designs?\s*(?:for|of|:|–|-)?\s*(?:an?\s+|the\s+)?/i, '').replace(/[\s,(–-]*\b(?:concept )?designs?(?: concept)?\)?\s*$/i, '').trim()) || r.en;
    await db.transaction(async (tx) => {
      await tx.update(products).set({ name, nameEn: en, updatedAt: new Date() }).where(eq(products.id, r.id));
      await tx.insert(audits).values({ actorId: null, action: 'Sửa tên sản phẩm', target: name, href: `/quan-tri/san-pham/${r.id}`, detail: `Tên trước: ${r.name} | ${r.en}` });
    });
    console.log(`[tên] ${r.name} -> ${name} | ${r.en} -> ${en}`);
  }
}
/** Sổ kho cho năm xưởng có sẵn: chia chỗ để và vài lượt xuất, để trang Kho không trống trơn. */
async function stockDemo() {
  const spots = ['Kệ 1', 'Kệ 2', 'Cửa hàng Hàng Gai'], day = 864e5;
  const rows = await db.select({ id: passports.id, w: passports.workshopId, serial: passports.serial, own: passports.ownerId }).from(passports).innerJoin(workshops, eq(workshops.id, passports.workshopId)).where(and(eq(workshops.demo, true), eq(passports.place, ''), isNull(passports.outAt)));
  for (const r of rows) {
    const place = spots[r.serial % 3], out = !r.own && r.serial % 4 === 1, at = new Date(Date.now() - ((r.serial * 37) % 26 + 1) * day);
    await db.update(passports).set({ place, ...(out ? { outAt: at, outWhy: r.serial % 9 === 0 ? 'gift' : 'sold' } : {}) }).where(eq(passports.id, r.id));
    if (out) await db.insert(stockMoves).values({ workshopId: r.w, passportId: r.id, kind: 'out', why: r.serial % 9 === 0 ? 'gift' : 'sold', place, createdAt: at });
  }
}
async function main() {
  if (!dbUrl()) return;
  // Danh sách làng nghề là dữ liệu thật, luôn có.
  await once('villages_3', seedVillages, '[làng nghề] Đã cập nhật danh sách.');
  await once('ten_san_pham_1', dropDesign, '[tên] Đã bỏ chữ “Thiết kế” trong tên sản phẩm.');
  await once('xuong_anh_that_1', polishShops, '[xưởng] Đã thay ảnh thật và gỡ nhãn minh họa.');
  if (process.env.SEED_DEMO !== '1') return;
  const has = (await db.select({ id: workshops.id }).from(workshops).where(eq(workshops.demo, true)).limit(1)).length > 0;
  // Đã xóa trong Cài đặt thì không tự nạp lại. Đổi số sau demo_ khi nội dung minh họa thay đổi nhiều.
  const [old] = await db.select().from(settings).where(eq(settings.key, 'demo_seeded'));
  if (!has && old) return;
  await once('demo_4', async () => { if (has) await wipeDemo(); await seedDemo(); await db.insert(settings).values({ key: 'demo_seeded', value: 'v4' }).onConflictDoNothing(); }, '[minh họa] Đã nạp năm xưởng, 22 món và bài viết.');
  await once('kho_mau_1', stockDemo, '[kho] Đã chia chỗ để cho năm xưởng có sẵn.');
}
main().then(() => process.exit(0), (e) => { console.error('[nạp dữ liệu]', e); process.exit(0); });
