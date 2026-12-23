import { getF, metaT } from '@/lib/lang';
import { eq } from 'drizzle-orm';
import { removeMember } from '@/actions/workshop';
import { ActButton, Sheet } from '@/components/client';
import { InviteSheet } from '@/components/gift';
import { Bar } from '@/components/ui';
import { db, members } from '@/db';
import { pageWorkshop } from '@/lib/auth';
export const generateMetadata = metaT('Thành viên');
export default async function Page({ params }: { params: Promise<{ slug: string }> }) {
  const { T } = await getF();
  const { workshop: w, isOwner } = await pageWorkshop((await params).slug);
  const ms = await db.query.members.findMany({ where: eq(members.workshopId, w.id), orderBy: members.createdAt, with: { user: { columns: { id: true, name: true, phone: true, email: true } } } });
  return <main className="page"><Bar title={T("Thành viên")} back={`/xuong/${w.slug}/them`} /><div className="stack l"><p>{T("Mời con cháu hoặc đại sứ số trong làng nhập liệu giúp, không cần đưa mật khẩu của bạn.")}</p><div className="list">{ms.map((m) => <div key={m.userId}><span className="grow"><b className="b">{m.user.name}</b><span className="small muted" style={{ display: 'block' }}>{m.role === 'owner' ? T("Chủ xưởng") : m.user.phone ?? m.user.email}</span></span>{isOwner && m.role !== 'owner' && <Sheet title={T("Gỡ {0}?", m.user.name)} trigger={T("Gỡ")} className="btn alt sm"><p>{T("Người này sẽ không vào được xưởng nữa.")}</p><ActButton action={removeMember} hidden={{ w: w.slug, id: m.userId }} className="btn bad">{T("Gỡ khỏi xưởng")}</ActButton></Sheet>}</div>)}</div>{isOwner && <InviteSheet w={w.slug} name={w.name} />}</div></main>;
}
