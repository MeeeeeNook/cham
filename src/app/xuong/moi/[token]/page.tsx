import { getF } from '@/lib/lang';
import Link from 'next/link';
import { and, eq, gt, isNull } from 'drizzle-orm';
import { acceptInvite } from '@/actions/workshop';
import { Auth } from '@/components/auth';
import { Form, Submit } from '@/components/client';
import { db, invites, workshops } from '@/db';
import { getUser } from '@/lib/auth';
import { sha } from '@/lib/util';
export const metadata = { title: 'Lời mời', robots: { index: false } };
export default async function Page({ params }: { params: Promise<{ token: string }> }) {
  const { T } = await getF();
  const { token } = await params;
  const [i] = await db.select({ name: workshops.name }).from(invites).innerJoin(workshops, eq(workshops.id, invites.workshopId)).where(and(eq(invites.id, sha(token)), isNull(invites.usedBy), gt(invites.expiresAt, new Date())));
  if (!i) return <Auth title={T("Lời mời không còn dùng được")} text={T("Lời mời chỉ dùng một lần, trong 3 ngày. Nhờ chủ xưởng gửi lại.")}><Link className="btn" href="/">{T("Về trang chính")}</Link></Auth>;
  return <Auth title={`Tham gia ${i.name}`} text={T("Bạn sẽ nhập được sản phẩm, viết bài, cấp hộ chiếu và trả lời khách cho xưởng này.")}>{(await getUser()) ? <Form action={acceptInvite} hidden={{ token }}><Submit>{T("Tham gia")}</Submit></Form> : <Link className="btn" href={`/dang-nhap?tiep=/xuong/moi/${token}`}>{T("Đăng nhập để tham gia")}</Link>}</Auth>;
}
