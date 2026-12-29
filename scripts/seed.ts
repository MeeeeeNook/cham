// Nạp danh sách làng nghề, và dữ liệu minh họa đúng một lần khi SEED_DEMO=1.
import { eq, sql } from 'drizzle-orm';
import { audits, db, dbUrl, products, settings, workshops } from '@/db';
import { seedDemo, seedVillages, wipeDemo } from '@/lib/demo';
import { level, levelShown } from '@/lib/nhip';
import { polishShops } from '@/lib/real';
import { seedSong } from '@/lib/song';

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
/** Sổ kho cho các xưởng mẫu: chia chỗ để và vài lượt xuất, để trang Kho không trống trơn. Làm gọn trong ba câu lệnh vì có cả nghìn chiếc. */
async function stockDemo() {
  const mine = sql`p.workshop_id in (select id from cham.workshops where demo or nap is not null) and p.place = '' and p.out_at is null`;
  await db.execute(sql`update cham.passports p set place = (array['Kệ 1', 'Kệ 2', 'Cửa hàng Hàng Gai'])[p.serial % 3 + 1],
    out_at = case when p.owner_id is null and p.status = 'active' and p.serial % 4 = 1 then greatest(p.created_at + interval '3 hours', now() - make_interval(days => (p.serial * 37) % 26 + 1)) end,
    out_why = case when p.owner_id is null and p.status = 'active' and p.serial % 4 = 1 then case when p.serial % 9 = 0 then 'gift' else 'sold' end else '' end where ${mine}`);
  await db.execute(sql`update cham.passports set out_at = null, out_why = '' where out_at > now()`);
  await db.execute(sql`insert into cham.stock_moves (workshop_id, passport_id, kind, why, place, created_at) select workshop_id, id, 'out', out_why, place, out_at from cham.passports p where out_at is not null and not exists (select 1 from cham.stock_moves m where m.passport_id = p.id) order by out_at`);
}
async function main() {
  if (!dbUrl()) return;
  // Danh sách làng nghề là dữ liệu thật, luôn có.
  await once('villages_3', seedVillages, '[làng nghề] Đã cập nhật danh sách.');
  await once('ten_san_pham_1', dropDesign, '[tên] Đã bỏ chữ “Thiết kế” trong tên sản phẩm.');
  await once('xuong_anh_that_1', polishShops, '[xưởng] Đã thay ảnh thật và gỡ nhãn minh họa.');
  const has = (await db.select({ id: workshops.id }).from(workshops).where(eq(workshops.demo, true)).limit(1)).length > 0;
  // Chỉ thêm khi web đã có xưởng mẫu; cơ sở dữ liệu trống của bài kiểm thì bỏ qua.
  if (has) await once('song_1', seedSong, '[dữ liệu mẫu] Đã thêm bảy xưởng, khách và lượt quét.');
  if (has) await once('song_2', level, '[dữ liệu mẫu] Đã bù lượt quét bảy ngày gần nhất.');
  if (has) await once('song_3', levelShown, '[dữ liệu mẫu] Đã bù lượt quét cho xưởng xem thử.');
  if (has) await once('kho_mau_1', stockDemo, '[kho] Đã chia chỗ để cho các xưởng mẫu.');
  if (process.env.SEED_DEMO !== '1') return;
  // Đã xóa trong Cài đặt thì không tự nạp lại. Đổi số sau demo_ khi nội dung minh họa thay đổi nhiều.
  const [old] = await db.select().from(settings).where(eq(settings.key, 'demo_seeded'));
  if (!has && old) return;
  await once('demo_4', async () => { if (has) await wipeDemo(); await seedDemo(); await db.insert(settings).values({ key: 'demo_seeded', value: 'v4' }).onConflictDoNothing(); }, '[minh họa] Đã nạp năm xưởng, 22 món và bài viết.');
  await once('kho_mau_1', stockDemo, '[kho] Đã chia chỗ để cho các xưởng mẫu.');
}
main().then(() => process.exit(0), (e) => { console.error('[nạp dữ liệu]', e); process.exit(0); });
