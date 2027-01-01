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
  const { T } = await getF();
  const { workshop: w, isOwner, user } = await pageWorkshop((await params).slug), b = `/xuong/${w.slug}`;
  const A: [string, string, string][] = [[`${b}/san-pham`, 'box', T("Sản phẩm")], [`${b}/khach-hoi`, 'chat', T("Khách hỏi")], [`${b}/ho-so`, 'store', T("Hồ sơ xưởng")], [`${b}/goi`, 'pass', T("Gói cước")], ['/thong-bao', 'bell', T("Thông báo")], ['/tai-khoan', 'user', T("Tài khoản")]];
  return <main className="page"><Bar title={T("Thêm")} /><div className="stack l"><div className="list">{A.map(([h, i, t]) => <Link key={h} href={h}><span style={{ color: 'var(--cham)' }}><Icon n={i} /></span><span className="grow">{t}</span><Icon n="next" s={20} /></Link>)}</div>
    <AppDoor />{!isOwner && <Sheet title={T("Rời {0}?", w.name)} trigger={T("Rời xưởng này")} className="btn bad"><p>{T("Bạn sẽ không còn thấy sản phẩm và hộ chiếu của xưởng.")}</p><ActButton action={removeMember} hidden={{ w: w.slug, id: user.id }} className="btn bad">{T("Rời xưởng")}</ActButton></Sheet>}</div></main>;
}
