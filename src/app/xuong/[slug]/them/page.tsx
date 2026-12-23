import Link from 'next/link';
import { removeMember } from '@/actions/workshop';
import { ActButton, Sheet } from '@/components/client';
import { Icon } from '@/components/icon';
import { Bar } from '@/components/ui';
import { pageWorkshop } from '@/lib/auth';
export const metadata = { title: 'Thêm' };
export default async function Page({ params }: { params: Promise<{ slug: string }> }) {
  const { workshop: w, isOwner, user } = await pageWorkshop((await params).slug), b = `/xuong/${w.slug}`;
  const A: [string, string, string][] = [['ho-so', 'store', 'Hồ sơ và tài khoản nhận tiền'], ['nghe-nhan', 'user', 'Nghệ nhân'], ['thanh-vien', 'plus', 'Thành viên hỗ trợ'], ['thong-ke', 'chart', 'Thống kê quét tem'], ['goi', 'pass', 'Gói và hạn mức']];
  return <main className="page"><Bar title="Thêm" /><div className="stack l"><div className="list">{A.map(([h, i, t]) => <Link key={h} href={`${b}/${h}`}><span style={{ color: 'var(--cham)' }}><Icon n={i} /></span><span className="grow">{t}</span><Icon n="next" s={20} /></Link>)}</div>
    <div className="list">{w.status === 'approved' && <Link href={`/co-so/${w.slug}`}><span style={{ color: 'var(--cham)' }}><Icon n="share" /></span><span className="grow">Trang người mua nhìn thấy</span><Icon n="next" s={20} /></Link>}<Link href="/tai-khoan"><span style={{ color: 'var(--cham)' }}><Icon n="user" /></span><span className="grow">Tài khoản và cơ sở khác</span><Icon n="next" s={20} /></Link></div>
    {!isOwner && <Sheet title={`Rời ${w.name}?`} trigger="Rời cơ sở này" className="btn bad"><p>Bạn sẽ không còn thấy sản phẩm và đơn hàng của cơ sở.</p><ActButton action={removeMember} hidden={{ w: w.slug, id: user.id }} className="btn bad">Rời cơ sở</ActButton></Sheet>}</div></main>;
}
