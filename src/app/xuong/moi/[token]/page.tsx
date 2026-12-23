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
  const { token } = await params;
  const [i] = await db.select({ name: workshops.name }).from(invites).innerJoin(workshops, eq(workshops.id, invites.workshopId)).where(and(eq(invites.id, sha(token)), isNull(invites.usedBy), gt(invites.expiresAt, new Date())));
  if (!i) return <Auth title="Lời mời không còn dùng được" text="Lời mời chỉ dùng một lần, trong 3 ngày. Nhờ chủ cơ sở gửi lại."><Link className="btn" href="/kham-pha">Về trang chính</Link></Auth>;
  return <Auth title={`Tham gia ${i.name}`} text="Bạn sẽ nhập được sản phẩm, cấp hộ chiếu và xử lý đơn hàng cho cơ sở này.">{(await getUser()) ? <Form action={acceptInvite} hidden={{ token }}><Submit>Tham gia</Submit></Form> : <Link className="btn" href={`/dang-nhap?tiep=/xuong/moi/${token}`}>Đăng nhập để tham gia</Link>}</Auth>;
}
