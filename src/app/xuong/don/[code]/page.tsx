import { and, eq } from 'drizzle-orm';
import { notFound, redirect } from 'next/navigation';
import { db, members, orders, workshops } from '@/db';
import { pageUser } from '@/lib/auth';
export default async function Page({ params }: { params: Promise<{ code: string }> }) {
  const { code } = await params, u = await pageUser(`/xuong/don/${code}`);
  const [r] = await db.select({ slug: workshops.slug }).from(orders).innerJoin(workshops, eq(workshops.id, orders.workshopId)).innerJoin(members, and(eq(members.workshopId, workshops.id), eq(members.userId, u.id))).where(eq(orders.code, code));
  if (!r) notFound();
  redirect(`/xuong/${r.slug}/don/${code}`);
}
