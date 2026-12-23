import { saveWorkshop } from '@/actions/workshop';
import { Form, Submit } from '@/components/client';
import { Bar } from '@/components/ui';
import { WorkshopFields } from '@/components/workshop-form';
import { db, villages } from '@/db';
import { pageWorkshop } from '@/lib/auth';
export const metadata = { title: 'Hồ sơ cơ sở' };
export default async function Page({ params }: { params: Promise<{ slug: string }> }) {
  const { workshop: w, isOwner } = await pageWorkshop((await params).slug);
  return <main className="page"><Bar title="Hồ sơ cơ sở" back={`/xuong/${w.slug}/them`} />{!isOwner ? <p className="msg info">Chỉ chủ cơ sở sửa được hồ sơ.</p> : <div className="stack l">
    {w.status === 'rejected' && <p className="msg err"><b>CHẠM cần bạn sửa</b>{w.reviewNote}</p>}
    <Form action={saveWorkshop} hidden={{ w: w.slug }}><WorkshopFields w={w} villages={await db.query.villages.findMany({ orderBy: villages.name })} /><Submit>{w.status === 'rejected' ? 'Lưu và gửi lại' : 'Lưu hồ sơ'}</Submit></Form></div>}</main>;
}
