import { eq } from 'drizzle-orm';
import { removeMember } from '@/actions/workshop';
import { ActButton, Sheet } from '@/components/client';
import { InviteSheet } from '@/components/gift';
import { Bar } from '@/components/ui';
import { db, members } from '@/db';
import { pageWorkshop } from '@/lib/auth';
export const metadata = { title: 'Thành viên' };
export default async function Page({ params }: { params: Promise<{ slug: string }> }) {
  const { workshop: w, isOwner } = await pageWorkshop((await params).slug);
  const ms = await db.query.members.findMany({ where: eq(members.workshopId, w.id), orderBy: members.createdAt, with: { user: { columns: { id: true, name: true, phone: true, email: true } } } });
  return <main className="page"><Bar title="Thành viên" back={`/xuong/${w.slug}/them`} /><div className="stack l"><p>Mời con cháu hoặc đại sứ số trong làng nhập liệu giúp, không cần đưa mật khẩu của bạn.</p><div className="list">{ms.map((m) => <div key={m.userId}><span className="grow"><b className="b">{m.user.name}</b><span className="small muted" style={{ display: 'block' }}>{m.role === 'owner' ? 'Chủ cơ sở' : m.user.phone ?? m.user.email}</span></span>{isOwner && m.role !== 'owner' && <Sheet title={`Gỡ ${m.user.name}?`} trigger="Gỡ" className="btn alt sm"><p>Người này sẽ không vào được cơ sở nữa.</p><ActButton action={removeMember} hidden={{ w: w.slug, id: m.userId }} className="btn bad">Gỡ khỏi cơ sở</ActButton></Sheet>}</div>)}</div>{isOwner && <InviteSheet w={w.slug} name={w.name} />}</div></main>;
}
