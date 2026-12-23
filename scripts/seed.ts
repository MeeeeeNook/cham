// Nạp dữ liệu mẫu đúng một lần khi SEED_DEMO=1. Đã xóa trong Cài đặt thì không tự nạp lại.
import { eq } from 'drizzle-orm';
import { db, dbUrl, settings, workshops } from '@/db';
import { refreshDemo, seedDemo } from '@/lib/demo';

async function once(key: string, run: () => Promise<unknown>, say: string) {
  const [mark] = await db.insert(settings).values({ key, value: new Date().toISOString() }).onConflictDoNothing().returning();
  if (!mark) return;
  try { await run(); console.log(say); } catch (e) { await db.delete(settings).where(eq(settings.key, key)); throw e; }
}
async function main() {
  if (process.env.SEED_DEMO !== '1' || !dbUrl()) return;
  const has = (await db.select({ id: workshops.id }).from(workshops).where(eq(workshops.demo, true)).limit(1)).length > 0;
  if (!has) await once('demo_seeded', async () => { await seedDemo(); await db.insert(settings).values({ key: 'demo_steps', value: 'mới' }).onConflictDoNothing(); }, '[mẫu] Đã nạp dữ liệu mẫu.');
  else await once('demo_steps', refreshDemo, '[mẫu] Đã bổ sung quy trình có ảnh.');
}
main().then(() => process.exit(0), (e) => { console.error('[mẫu]', e); process.exit(0); });
