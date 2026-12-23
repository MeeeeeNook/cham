import 'server-only';
import { eq } from 'drizzle-orm';
import { db, members, notifications, users, type Tx } from '@/db';
import { realAdminWhere } from './admin-role-db';

export async function notify(userIds: string[], n: { title: string; body?: string; href?: string }, tx: Tx | typeof db = db) {
  const ids = [...new Set(userIds)];
  if (ids.length) await tx.insert(notifications).values(ids.map((userId) => ({ userId, title: n.title, body: n.body ?? '', href: n.href ?? null })));
}
export const staffOf = async (workshopId: string) => (await db.select({ id: members.userId }).from(members).where(eq(members.workshopId, workshopId))).map((r) => r.id);
export const admins = async () => (await db.select({ id: users.id }).from(users).where(realAdminWhere())).map((r) => r.id);
