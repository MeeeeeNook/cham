import { draftKeyFor } from '@/lib/draft-key';
import { getF, metaT } from '@/lib/lang';
import Link from 'next/link';
import { Bar } from '@/components/ui';
import { WorkshopEditor } from '@/components/workshop-form';
import { db, villages } from '@/db';
import { pageWorkshop } from '@/lib/auth';
import { canLeaveDemoPhoneBlank } from '@/lib/workshop-phone';
export const generateMetadata = metaT('Trang của xưởng');
export default async function Page({ params }: { params: Promise<{ slug: string }> }) {
  const { T } = await getF();
  const { workshop: w, isOwner, user } = await pageWorkshop((await params).slug);
  const vs = await db.select({ id: villages.id, name: villages.name, province: villages.province }).from(villages).orderBy(villages.name);
  return <main className="page"><Bar title={T("Trang của xưởng")}>{w.status === 'approved' && <Link className="btn alt sm" href={`/nha-ban/${w.slug}`}>{T("Xem như khách")}</Link>}</Bar><div className="stack" style={{ marginBottom: 18 }}><p className="muted">{T("Đây là nội dung khách thấy khi vào xem xưởng. Ảnh, giờ mở cửa và liên hệ lưu là lên ngay. Tên, nghề và phần chữ kể về xưởng thì CHẠM đọc lại trước khi đăng.")}</p>{!isOwner && <p className="msg info">{T("Trang này chỉ chủ xưởng sửa được. Bạn xem được, còn sửa thì nhờ chủ xưởng.")}</p>}{w.pending && <p className="msg info">{T("Phần chữ bạn vừa sửa đang chờ CHẠM đọc. Khách vẫn thấy bản cũ cho tới lúc đó.")}</p>}{w.status === 'rejected' && <p className="msg err"><b>{T("Cần sửa rồi gửi lại")}</b>{w.reviewNote}</p>}</div><WorkshopEditor key={draftKeyFor(user, `xuong-${w.slug}`) ?? 'preview'} draftKey={isOwner ? draftKeyFor(user, `xuong-${w.slug}`) : undefined} w={w} villages={vs} locked={!isOwner} allowBlankPhone={canLeaveDemoPhoneBlank(w, { demo: user.demo, isOwner })} /></main>;
}
