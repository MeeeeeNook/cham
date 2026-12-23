import { and, eq } from 'drizzle-orm';
import { redirect } from 'next/navigation';
import { db, notifications } from '@/db';
import { getUser, safeNext } from '@/lib/auth';
import { isId } from '@/lib/util';
/** Mở một thông báo: đánh dấu đã đọc rồi tới đúng trang. */
export async function GET(_: Request, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params, u = await getUser();
  const [n] = u && isId(id) ? await db.update(notifications).set({ readAt: new Date() }).where(and(eq(notifications.id, id), eq(notifications.userId, u.id))).returning({ href: notifications.href }) : [];
  redirect(n?.href ? safeNext(n.href) : '/thong-bao');
}
