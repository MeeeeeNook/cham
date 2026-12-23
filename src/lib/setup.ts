import 'server-only';
import { count, eq, inArray } from 'drizzle-orm';
import { db, settings, users } from '@/db';
import { sha } from './util';
import { realAdminWhere } from './admin-role-db';

/**
 * Mã tạo quản trị viên:
 * - SETUP_TOKEN chỉ dùng được khi chưa có quản trị viên nào.
 * - ADMIN_CODES là danh sách mã cách nhau bằng dấu phẩy, mỗi mã dùng một lần.
 */
const norm = (s: string) => s.toUpperCase().replace(/[^0-9A-Z]/g, '');
const codes = () => (process.env.ADMIN_CODES ?? '').split(',').map(norm).filter((c) => c.length >= 12);
const isCode = (raw: string) => codes().some((c) => sha(c) === sha(norm(raw)));
export const setupKey = (raw: string) => 'setup_used:' + sha(isCode(raw) ? norm(raw) : raw);
const noAdmin = async () => !(await db.select({ n: count() }).from(users).where(realAdminWhere(true)))[0].n;

export async function checkSetupCode(raw: string) {
  if (isCode(raw)) return !(await db.select().from(settings).where(eq(settings.key, setupKey(raw)))).length;
  const first = process.env.SETUP_TOKEN;
  return Boolean(first) && sha(raw) === sha(first!) && (await noAdmin());
}
export async function setupOpen() {
  const all = [...new Set(codes())];
  if (all.length && (await db.select({ k: settings.key }).from(settings).where(inArray(settings.key, all.map(setupKey)))).length < all.length) return true;
  return Boolean(process.env.SETUP_TOKEN) && (await noAdmin());
}
