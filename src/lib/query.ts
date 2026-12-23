import 'server-only';
import { eq } from 'drizzle-orm';
import { db, workshops } from '@/db';
/** Các cơ sở đang được phép hiển thị. */
export const live = () => db.select({ id: workshops.id }).from(workshops).where(eq(workshops.status, 'approved'));
export type SP = Promise<Record<string, string | string[] | undefined>>;
export const one = (v: string | string[] | undefined) => (Array.isArray(v) ? v[0] : v) ?? '';
export const pageNo = (v: string) => Math.min(500, Math.max(1, parseInt(v, 10) || 1));
export const like = (q: string) => `%${q.replace(/[\\%_]/g, (c) => '\\' + c)}%`;
