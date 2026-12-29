import { getF, metaT } from '@/lib/lang';
import Link from 'next/link';
import { removeMember } from '@/actions/workshop';
import { ActButton, Sheet } from '@/components/client';
import { AppDoor } from '@/components/chip-button';
import { Icon } from '@/components/icon';
import { Bar } from '@/components/ui';
import { pageWorkshop } from '@/lib/auth';
export const generateMetadata = metaT('Thêm');
export default async function Page({ params }: { params: Promise<{ slug: string }> }) {
  const { T, t } = await getF();
  const { workshop: w, isOwner, user } = await pageWorkshop((await params).slug), b = `/xuong/${w.slug}`;
  const A: [string, string, string][] = [['san-pham', 'box', T("Sản phẩm")], ['khach-hoi', 'chat', T("Khách hỏi")], ['ghi-chip', 'light', t('Ghi chip NFC', 'Write NFC chips')], ['ho-so', 'store', T("Hồ sơ xưởng")], ['bai-viet', 'order', T("Bài viết")], ['nghe-nhan', 'user', T("Nghệ nhân")], ['thanh-vien', 'plus', T("Thành viên hỗ trợ")], ['thong-ke', 'chart', T("Thống kê quét tem")], ['goi', 'pass', T("Gói và hạn mức")], ['tro-giup', 'help', T("Cần giúp")]];
  return <main className="page"><Bar title={T("Thêm")} /><div className="stack l"><div className="list">{A.map(([h, i, t]) => <Link key={h} href={`${b}/${h}`}><span style={{ color: 'var(--cham)' }}><Icon n={i} /></span><span className="grow">{t}</span><Icon n="next" s={20} /></Link>)}</div>
    <div className="list">{w.status === 'approved' && <Link href={`/nha-ban/${w.slug}`}><span style={{ color: 'var(--cham)' }}><Icon n="share" /></span><span className="grow">{T("Trang người mua nhìn thấy")}</span><Icon n="next" s={20} /></Link>}<Link href="/thong-bao"><span style={{ color: 'var(--cham)' }}><Icon n="bell" /></span><span className="grow">{T("Thông báo")}</span><Icon n="next" s={20} /></Link><Link href="/tai-khoan"><span style={{ color: 'var(--cham)' }}><Icon n="user" /></span><span className="grow">{T("Tài khoản và xưởng khác")}</span><Icon n="next" s={20} /></Link></div>
    <AppDoor />{!isOwner && <Sheet title={T("Rời {0}?", w.name)} trigger={T("Rời xưởng này")} className="btn bad"><p>{T("Bạn sẽ không còn thấy sản phẩm và hộ chiếu của xưởng.")}</p><ActButton action={removeMember} hidden={{ w: w.slug, id: user.id }} className="btn bad">{T("Rời xưởng")}</ActButton></Sheet>}</div></main>;
}
