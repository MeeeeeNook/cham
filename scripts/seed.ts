// Nạp danh sách làng nghề, và dữ liệu minh họa đúng một lần khi SEED_DEMO=1.
import { eq, sql } from 'drizzle-orm';
import { audits, db, dbUrl, products, settings, workshops } from '@/db';
import { seedDemo, seedVillages, wipeDemo } from '@/lib/demo';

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
/** Rà các chỗ còn chữ “minh họa”, “demo”, “thử” trong nội dung. Chỉ đọc, in ra nhật ký bản dựng. */
async function scanLabels() {
  const re = '(minh h(ọ|o)(a|ạ)|\\mdemo\\M|fictional|hư cấu|giả lập|\\(thử|chạy thử|món thử|xưởng thử|khách thử|illustrat|\\mconcept\\M|dự kiến|estimate|nhóm (vẽ|dựng|chạm)|\\mAI\\M)';
  const T: Record<string, [string, string[]]> = {
    workshops: ['slug', ['name', 'about', 'about_en', 'tagline', 'tagline_en', 'heritage', 'heritage_en', 'hours', 'hours_en', 'visit_note', 'visit_note_en', 'address']],
    artisans: ['id', ['name', 'title', 'title_en', 'bio', 'bio_en']], users: ['id', ['name']], comments: ['id', ['body']],
    inquiries: ['id', ['name', 'message', 'reply']], batches: ['id', ['note']], villages: ['slug', ['name', 'about', 'about_en']],
    products: ['slug', ['name', 'name_en', 'summary', 'summary_en', 'story', 'story_en', 'materials', 'materials_en', 'technique', 'technique_en', 'pattern', 'pattern_en', 'source', 'source_en', 'origin', 'origin_en', 'usage', 'usage_en', 'dimensions', 'dimensions_en', 'weight', 'care', 'care_en', 'steps', 'steps_en']],
    posts: ['slug', ['title', 'title_en', 'excerpt', 'excerpt_en', 'body', 'body_en', 'tags']],
  };
  for (const [t, [key, cols]] of Object.entries(T)) for (const c of cols) {
    const has = (await db.execute(sql`select 1 from information_schema.columns where table_schema='cham' and table_name=${t} and column_name=${c}`)).rows.length;
    if (!has) continue;
    const { rows } = await db.execute(sql`select ${sql.raw(key)}::text as k, ${sql.raw(c)}::text as v from ${sql.raw('cham.' + t)} where ${sql.raw(c)}::text ~* ${re}`);
    for (const r of rows as { k: string; v: string }[]) console.log(`[soi] ${t}|${r.k}|${c}|${t === 'posts' && c.startsWith('body') ? [...r.v.matchAll(new RegExp('.{0,90}(?:' + re.replaceAll('\\m', '\\b').replaceAll('\\M', '\\b') + ').{0,90}', 'gi'))].map((m) => m[0]).slice(0, 8).join(' ⏎ ') : r.v.replace(/\n/g, ' ⏎ ').slice(0, 700)}`);
  }
  const { rows } = await db.execute(sql`select p.slug, count(*)::int n, count(h.owner_id)::int o from cham.passports h join cham.products p on p.id=h.product_id where h.snapshot::text ~* ${re} group by 1`);
  for (const r of rows) console.log('[soi] hộ chiếu', JSON.stringify(r));
}
async function main() {
  if (!dbUrl()) return;
  // Danh sách làng nghề là dữ liệu thật, luôn có.
  await once('villages_3', seedVillages, '[làng nghề] Đã cập nhật danh sách.');
  await once('ten_san_pham_1', dropDesign, '[tên] Đã bỏ chữ “Thiết kế” trong tên sản phẩm.');
  await once('soi_nhan_1', scanLabels, '[soi] Xong.');
  if (process.env.SEED_DEMO !== '1') return;
  const has = (await db.select({ id: workshops.id }).from(workshops).where(eq(workshops.demo, true)).limit(1)).length > 0;
  // Đã xóa trong Cài đặt thì không tự nạp lại. Đổi số sau demo_ khi nội dung minh họa thay đổi nhiều.
  const [old] = await db.select().from(settings).where(eq(settings.key, 'demo_seeded'));
  if (!has && old) return;
  await once('demo_4', async () => { if (has) await wipeDemo(); await seedDemo(); await db.insert(settings).values({ key: 'demo_seeded', value: 'v4' }).onConflictDoNothing(); }, '[minh họa] Đã nạp năm xưởng, 22 món và bài viết.');
}
main().then(() => process.exit(0), (e) => { console.error('[nạp dữ liệu]', e); process.exit(0); });
