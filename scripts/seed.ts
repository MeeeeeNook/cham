// Nạp dữ liệu mẫu đúng một lần khi SEED_DEMO=1. Đã xóa trong Cài đặt thì không tự nạp lại.
import { eq } from 'drizzle-orm';
import { db, dbUrl, settings, workshops } from '@/db';
import { seedDemo } from '@/lib/demo';

async function main() {
  if (process.env.SEED_DEMO !== '1' || !dbUrl()) return;
  const [mark] = await db.insert(settings).values({ key: 'demo_seeded', value: new Date().toISOString() }).onConflictDoNothing().returning();
  if (!mark) return console.log('[mẫu] Đã nạp trước đó, bỏ qua.');
  if ((await db.select({ id: workshops.id }).from(workshops).where(eq(workshops.demo, true)).limit(1)).length) return;
  try { await seedDemo(); console.log('[mẫu] Đã nạp dữ liệu mẫu.'); } catch (e) { await db.delete(settings).where(eq(settings.key, 'demo_seeded')); throw e; }
}
main().then(() => process.exit(0), (e) => { console.error('[mẫu]', e); process.exit(0); });
