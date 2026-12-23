import { isRealAdmin } from '@/lib/admin-role';
import { and, eq } from 'drizzle-orm';
import { redirect } from 'next/navigation';
import { db, members, passports, workshops } from '@/db';
import { pageUser } from '@/lib/auth';
/** Đường dẫn chung trong thông báo: người của xưởng và quản trị viên tới màn khác nhau. */
export default async function Page({ params }: { params: Promise<{ code: string }> }) {
  const { code } = await params, u = await pageUser(`/xuong/canh-bao/${code}`);
  const [r] = await db.select({ slug: workshops.slug }).from(passports).innerJoin(workshops, eq(workshops.id, passports.workshopId)).innerJoin(members, and(eq(members.workshopId, workshops.id), eq(members.userId, u.id))).where(and(eq(passports.code,code),u.guest?eq(workshops.demo,true):undefined));
  redirect(r ? `/xuong/${r.slug}/ho-chieu/${code}` : isRealAdmin(u) ? '/quan-tri/bao-cao' : `/p/${code}`);
}
