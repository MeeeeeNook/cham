import 'server-only';
import { randomBytes } from 'node:crypto';
import { eq, inArray } from 'drizzle-orm';
import { db, settings } from '@/db';

/** Khóa bí mật tự sinh một lần, lưu trong cơ sở dữ liệu. */
export async function secret(key: string) {
  const [r] = await db.select().from(settings).where(eq(settings.key, key));
  if (r) return r.value;
  await db.insert(settings).values({ key, value: randomBytes(16).toString('hex') }).onConflictDoNothing();
  const [s] = await db.select().from(settings).where(eq(settings.key, key));
  return s.value;
}
export const BANK_KEYS = ['bank_bin', 'bank_account', 'bank_holder', 'support_phone', 'support_email'] as const;
export async function platform() {
  const rows = await db.select().from(settings).where(inArray(settings.key, [...BANK_KEYS]));
  const m = Object.fromEntries(rows.map((r) => [r.key, r.value]));
  return { bankBin: m.bank_bin ?? '', bankAccount: m.bank_account ?? '', bankHolder: m.bank_holder ?? '', phone: m.support_phone ?? '', email: m.support_email ?? '' };
}
export async function setSetting(key: string, value: string) {
  await db.insert(settings).values({ key, value }).onConflictDoUpdate({ target: settings.key, set: { value } });
}
