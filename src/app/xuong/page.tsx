import Link from 'next/link';
import { redirect } from 'next/navigation';
import { eq } from 'drizzle-orm';
import { logout } from '@/actions/account';
import { ActButton } from '@/components/client';
import { Icon, Seal, Weave } from '@/components/icon';
import { LangProvider } from '@/components/lang';
import { statusKind } from '@/components/ui';
import { db, members, workshops } from '@/db';
import { getUser } from '@/lib/auth';
import { FREE_PASSPORTS, WORKSHOP_STATUS } from '@/lib/format';
import { one, type SP } from '@/lib/query';

export const metadata = { title: 'Cổng cơ sở', description: 'Nơi chủ cơ sở thủ công đăng sản phẩm, cấp hộ chiếu số và nhận đơn.' };
const STEPS: [string, string][] = [
  ['Gửi hồ sơ cơ sở', 'Ba bước ngắn, khoảng 5 phút. Nói thay vì gõ cũng được.'],
  ['CHẠM gọi xác minh', 'Chúng tôi gọi vào số của xưởng rồi duyệt.'],
  ['Đăng sản phẩm', 'Bạn chụp ảnh và kể bằng tiếng Việt. CHẠM kiểm tra và làm bản tiếng Anh.'],
  ['Cấp hộ chiếu, in tem', 'Mỗi món một mã riêng. In tem ngay từ điện thoại.'],
];
export default async function Page({ searchParams }: { searchParams: SP }) {
  const u = await getUser();
  const ws = u ? await db.select({ slug: workshops.slug, name: workshops.name, status: workshops.status, role: members.role }).from(members).innerJoin(workshops, eq(workshops.id, members.workshopId)).where(eq(members.userId, u.id)) : [];
  if (ws.length === 1 && !one((await searchParams).ds)) redirect(`/xuong/${ws[0].slug}`);
  return <LangProvider lang="vi"><main className="page bare" lang="vi">
    <div className="row" style={{ padding: 'calc(var(--sat) + 12px) 0 14px' }}><Link href="/xuong" className="logo"><Seal />CHẠM</Link><span className="grow b muted">Cổng cơ sở</span><Link className="btn alt sm" href="/kham-pha">Trang mua</Link></div>
    <div className="stack l">
      {ws.length > 0 ? <section className="stack"><h1>Chọn cơ sở</h1><div className="list">{ws.map((w) => <Link key={w.slug} href={`/xuong/${w.slug}`}><span style={{ color: 'var(--cham)' }}><Icon n="store" /></span><span className="grow"><b className="b">{w.name}</b><span className="small muted" style={{ display: 'block' }}>{w.role === 'owner' ? 'Chủ cơ sở' : 'Thành viên'}</span></span><span className={`tag ${statusKind(w.status)}`}>{WORKSHOP_STATUS[w.status]}</span></Link>)}</div><Link className="btn alt" href="/xuong/mo">Mở cơ sở khác</Link></section>
        : <><section className="hero"><Weave id="wx" /><h1>Để tên bạn đi cùng món đồ</h1><p>Cấp hộ chiếu số cho hàng thủ công, chống hàng nhái và bán thẳng cho khách trong nước lẫn quốc tế. Dùng thử {FREE_PASSPORTS} hộ chiếu miễn phí.</p><Link className="btn" href={u ? '/xuong/mo' : '/dang-ky?tiep=/xuong/mo'}>Đăng ký cơ sở</Link></section>
          {!u && <p style={{ textAlign: 'center' }}>Đã có tài khoản? <Link className="link b" href="/dang-nhap?tiep=/xuong">Đăng nhập cổng cơ sở</Link></p>}
          <section className="stack"><h2>Bốn bước để bắt đầu</h2><div className="card"><ol className="steps">{STEPS.map(([a, b]) => <li key={a}><div><h3>{a}</h3><p className="muted">{b}</p></div></li>)}</ol></div></section>
          <section className="stack"><h2>Hay được hỏi</h2>
            <details className="fold"><summary>Tôi không rành điện thoại thì sao?</summary><div><p>Mời con cháu hoặc người quen vào làm thành viên. Họ nhập giúp bạn bằng tài khoản riêng, không cần mật khẩu của bạn.</p></div></details>
            <details className="fold"><summary>Tài khoản mua hàng cũ dùng được không?</summary><div><p>Được. Một tài khoản dùng cho cả hai trang, bạn chỉ cần đăng nhập ở đây rồi gửi hồ sơ cơ sở.</p></div></details>
            <details className="fold"><summary>Phí thế nào?</summary><div className="stack"><p>Dùng thử miễn phí, sau đó trả theo năm. Bán được hàng thì CHẠM thu 8% tiền hàng.</p><Link className="btn alt" href="/bang-gia">Xem bảng giá</Link></div></details></section></>}
      {u && <div className="stack s" style={{ justifyItems: 'center' }}><p className="small muted">Đang đăng nhập: {u.name}</p><ActButton action={logout} hidden={{}} className="btn alt sm">Đăng xuất</ActButton></div>}
    </div></main></LangProvider>;
}
