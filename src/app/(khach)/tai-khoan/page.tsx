import Link from 'next/link';
import { and, count, desc, eq, gt, isNull } from 'drizzle-orm';
import { changePassword, deleteAccount, logout, logoutOther, saveProfile } from '@/actions/account';
import { ActButton, Field, Form, Password, Select, Sheet, Submit } from '@/components/client';
import { Icon } from '@/components/icon';
import { Bar, statusKind } from '@/components/ui';
import { db, members, notifications, sessions, workshops } from '@/db';
import { getSession, pageUser } from '@/lib/auth';
import { ago, PROVINCES, WORKSHOP_STATUS } from '@/lib/format';
export const metadata = { title: 'Tôi' };
const Item = ({ href, icon, text, n }: { href: string; icon: string; text: string; n?: number }) => <Link href={href}><span style={{ color: 'var(--cham)' }}><Icon n={icon} /></span><span className="grow">{text}</span>{!!n && <span className="tag bad">{n}</span>}<Icon n="next" s={20} /></Link>;
export default async function Page() {
  const u = await pageUser('/tai-khoan'), me = await getSession();
  const [ws, [n], ss] = await Promise.all([
    db.select({ slug: workshops.slug, name: workshops.name, status: workshops.status, role: members.role }).from(members).innerJoin(workshops, eq(workshops.id, members.workshopId)).where(eq(members.userId, u.id)),
    db.select({ n: count() }).from(notifications).where(and(eq(notifications.userId, u.id), isNull(notifications.readAt))),
    db.select().from(sessions).where(and(eq(sessions.userId, u.id), gt(sessions.expiresAt, new Date()))).orderBy(desc(sessions.createdAt)).limit(10),
  ]);
  return <main className="page"><Bar title={u.name} /><div className="stack l">
    <p className="muted" style={{ marginTop: -14 }}>{[u.phone, u.email].filter(Boolean).join(', ')}</p>
    <div className="list"><Item href="/thong-bao" icon="bell" text="Thông báo" n={n.n} /><Item href="/don" icon="order" text="Đơn đã mua" /><Item href="/gio" icon="cart" text="Giỏ hàng" /><Item href="/yeu-thich" icon="heart" text="Đã lưu" /></div>
    <section className="stack"><h2>Cơ sở của tôi</h2><div className="list">{ws.map((w) => <Link key={w.slug} href={`/xuong/${w.slug}`}><span style={{ color: 'var(--cham)' }}><Icon n="store" /></span><span className="grow"><b className="b">{w.name}</b><span className="small muted" style={{ display: 'block' }}>{w.role === 'owner' ? 'Chủ cơ sở' : 'Thành viên'}</span></span><span className={`tag ${statusKind(w.status)}`}>{WORKSHOP_STATUS[w.status]}</span></Link>)}<Item href="/xuong/mo" icon="plus" text="Mở cơ sở mới" /></div></section>
    {u.role === 'admin' && <div className="list"><Item href="/quan-tri" icon="shield" text="Quản trị CHẠM" /></div>}
    <section className="stack"><h2>Tài khoản</h2>
      <Sheet title="Thông tin của tôi" trigger="Sửa thông tin và địa chỉ"><Form action={saveProfile}><Field label="Họ tên" name="name" defaultValue={u.name} autoComplete="name" /><Field label="Số điện thoại" name="phone" type="tel" defaultValue={u.phone ?? ''} autoComplete="tel" /><Field label="Email" name="email" type="email" defaultValue={u.email ?? ''} autoComplete="email" /><Select label="Tỉnh, thành phố" name="province" options={PROVINCES} empty="Chưa chọn" defaultValue={u.province ?? ''} /><Field label="Địa chỉ nhận hàng" name="address" defaultValue={u.address ?? ''} autoComplete="street-address" /><Password label="Mật khẩu hiện tại" name="password" autoComplete="current-password" hint="Chỉ cần khi đổi số điện thoại hoặc email." /><Submit>Lưu</Submit></Form></Sheet>
      <Sheet title="Đổi mật khẩu" trigger="Đổi mật khẩu"><Form action={changePassword} reset><Password label="Mật khẩu hiện tại" name="current" autoComplete="current-password" /><Password label="Mật khẩu mới" name="password" autoComplete="new-password" hint="Ít nhất 8 ký tự." /><Submit>Đổi mật khẩu</Submit></Form></Sheet>
      <Sheet title="Thiết bị đang đăng nhập" trigger={`Thiết bị đang đăng nhập (${ss.length})`}><div className="stack">{ss.map((s) => <div key={s.id} className="between"><span><b className="b">{s.device}</b><span className="small muted" style={{ display: 'block' }}>{s.id === me?.sid ? 'Thiết bị này' : `Đăng nhập ${ago(s.createdAt)}`}</span></span>{s.id !== me?.sid && <ActButton action={logoutOther} hidden={{ sid: s.id }} className="btn alt sm">Đăng xuất</ActButton>}</div>)}{ss.length > 1 && <ActButton action={logoutOther} hidden={{}} className="btn bad">Đăng xuất mọi thiết bị khác</ActButton>}</div></Sheet>
      <ActButton action={logout} hidden={{}} className="btn full">Đăng xuất</ActButton></section>
    <section className="stack s small" style={{ justifyItems: 'center' }}><Link className="link" style={{ padding: 10 }} href="/bang-gia">Bảng giá cho cơ sở</Link><Link className="link" style={{ padding: 10 }} href="/dieu-khoan">Điều khoản và quyền riêng tư</Link>
      <Sheet title="Xóa tài khoản?" trigger="Xóa tài khoản" className="btn bad sm"><p>Tên, số điện thoại, email và địa chỉ của bạn sẽ bị xóa. Tủ đồ không còn đứng tên bạn. Việc này không hoàn lại được.</p><Form action={deleteAccount}><Password label="Mật khẩu" name="password" autoComplete="current-password" /><Submit className="btn bad full">Xóa vĩnh viễn</Submit></Form></Sheet></section>
  </div></main>;
}
