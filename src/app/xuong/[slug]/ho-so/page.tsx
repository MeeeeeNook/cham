import { getF, metaT } from '@/lib/lang';
import Link from 'next/link';
import { Icon } from '@/components/icon';
import { Bar } from '@/components/ui';
import { WorkshopEditor } from '@/components/workshop-form';
import { db, villages } from '@/db';
import { pageWorkshop } from '@/lib/auth';
export const generateMetadata = metaT('Trang của xưởng');
export default async function Page({ params }: { params: Promise<{ slug: string }> }) {
  const { T, t } = await getF();
  const { workshop: w, isOwner } = await pageWorkshop((await params).slug);
  const vs = await db.select({ id: villages.id, name: villages.name, province: villages.province }).from(villages).orderBy(villages.name);
  return <main className="page"><Bar title={T("Hồ sơ xưởng")}>{w.status === 'approved' && <Link className="btn alt sm" href={`/nha-ban/${w.slug}`}>{T("Xem như khách")}</Link>}</Bar><div className="stack" style={{ marginBottom: 18 }}><div className="list">{([['nghe-nhan', 'user', T("Nghệ nhân")], ['thanh-vien', 'plus', T("Thành viên")], ['bai-viet', 'order', T("Bài viết")], ['tro-giup', 'help', T("Cần giúp")]] as const).map(([h, i, x]) => <Link key={h} href={`/xuong/${w.slug}/${h}`}><span style={{ color: 'var(--cham)' }}><Icon n={i} /></span><span className="grow">{x}</span><Icon n="next" s={20} /></Link>)}</div>{!isOwner && <p className="msg info">{t('Chỉ chủ xưởng sửa được trang này.', 'Only the owner can edit this page.')}</p>}{w.pending && <p className="msg info">{t('Phần vừa sửa đang chờ CHẠM duyệt.', 'Your edits are waiting for review.')}</p>}{w.status === 'rejected' && <p className="msg err"><b>{T("Cần sửa rồi gửi lại")}</b>{w.reviewNote}</p>}</div><WorkshopEditor w={w} villages={vs} locked={!isOwner} /></main>;
}
