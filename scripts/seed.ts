// Nạp danh sách làng nghề, và dữ liệu minh họa đúng một lần khi SEED_DEMO=1.
import { eq } from 'drizzle-orm';
import { db, dbUrl, settings, workshops } from '@/db';
import { seedDemo, seedVillages, wipeDemo } from '@/lib/demo';

async function once(key: string, run: () => Promise<unknown>, say: string) {
  const [mark] = await db.insert(settings).values({ key, value: new Date().toISOString() }).onConflictDoNothing().returning();
  if (!mark) return;
  try { await run(); console.log(say); } catch (e) { await db.delete(settings).where(eq(settings.key, key)); throw e; }
}
async function main() {
  if (!dbUrl()) return;
  // Danh sách làng nghề là dữ liệu thật, luôn có.
  await once('villages_3', seedVillages, '[làng nghề] Đã cập nhật danh sách.');
  if (process.env.SEED_DEMO !== '1') return;
  const has = (await db.select({ id: workshops.id }).from(workshops).where(eq(workshops.demo, true)).limit(1)).length > 0;
  // Đã xóa trong Cài đặt thì không tự nạp lại. Đổi số sau demo_ khi nội dung minh họa thay đổi nhiều.
  const [old] = await db.select().from(settings).where(eq(settings.key, 'demo_seeded'));
  if (!has && old) return;
  await once('demo_4', async () => { if (has) await wipeDemo(); await seedDemo(); await db.insert(settings).values({ key: 'demo_seeded', value: 'v4' }).onConflictDoNothing(); }, '[minh họa] Đã nạp năm xưởng, 22 món và bài viết.');
}
main().then(() => process.exit(0), (e) => { console.error('[nạp dữ liệu]', e); process.exit(0); });
