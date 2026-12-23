import Link from 'next/link';
import { and, count, desc, eq, gt, isNull } from 'drizzle-orm';
import { changePassword, deleteAccount, logout, logoutOther, saveProfile } from '@/actions/account';
import { ActButton, Field, Form, Password, Select, Sheet, Submit } from '@/components/client';
import { LangSwitch } from '@/components/lang';
import { Icon } from '@/components/icon';
import { Bar, statusKind } from '@/components/ui';
import { db, villageManagers, members, notifications, sessions, workshops } from '@/db';
import { getSession, pageUser } from '@/lib/auth';
import { PROVINCES, WORKSHOP_STATUS } from '@/lib/format';
import { getF, meta } from '@/lib/lang';
export const generateMetadata = meta('Tôi', 'Me');
const Item = ({ href, icon, text, n }: { href: string; icon: string; text: string; n?: number }) => <Link href={href}><span style={{ color: 'var(--cham)' }}><Icon n={icon} /></span><span className="grow">{text}</span>{!!n && <span className="tag bad">{n}</span>}<Icon n="next" s={20} /></Link>;
export default async function Page() {
  const { ago, en, t } = await getF();
  const u = await pageUser('/tai-khoan'), me = await getSession();
  const [vm, ws, [n], ss] = await Promise.all([
    db.select().from(villageManagers).where(eq(villageManagers.userId, u.id)),
    db.select({ slug: workshops.slug, name: workshops.name, status: workshops.status, role: members.role }).from(members).innerJoin(workshops, eq(workshops.id, members.workshopId)).where(eq(members.userId, u.id)),
    db.select({ n: count() }).from(notifications).where(and(eq(notifications.userId, u.id), isNull(notifications.readAt))),
    db.select().from(sessions).where(and(eq(sessions.userId, u.id), gt(sessions.expiresAt, new Date()))).orderBy(desc(sessions.createdAt)).limit(10),
  ]);
  return <main className="page"><Bar title={u.name}><LangSwitch /></Bar><div className="stack l">
    <p className="muted" style={{ marginTop: -14 }}>{[u.phone, u.email].filter(Boolean).join(', ')}</p>
    <div className="list"><Item href="/thong-bao" icon="bell" text={t('Thông báo', 'Notifications')} n={n.n} /><Item href="/don" icon="order" text={t('Đơn đã mua', 'My orders')} /><Item href="/gio" icon="cart" text={t('Giỏ hàng', 'Cart')} /><Item href="/yeu-thich" icon="heart" text={t('Đã lưu', 'Saved')} /></div>
    <section className="stack"><h2>{t('Cơ sở của tôi', 'My workshops')}</h2><div className="list">{ws.map((w) => <Link key={w.slug} href={`/xuong/${w.slug}`}><span style={{ color: 'var(--cham)' }}><Icon n="store" /></span><span className="grow"><b className="b">{w.name}</b><span className="small muted" style={{ display: 'block' }}>{w.role === 'owner' ? t('Chủ cơ sở', 'Owner') : t('Thành viên', 'Member')}</span></span><span className={`tag ${statusKind(w.status)}`}>{en ? { pending: 'In review', approved: 'Active', rejected: 'Needs changes', suspended: 'Suspended' }[w.status] : WORKSHOP_STATUS[w.status]}</span></Link>)}<Item href="/xuong?ds=1" icon="plus" text={ws.length ? t('Cổng cơ sở', 'Workshop portal') : t('Mở cơ sở trên CHẠM', 'Open a workshop on CHẠM')} /></div></section>
    {vm.length > 0 && <div className="list"><Item href="/lang" icon="chart" text={t('Số liệu làng nghề', 'Village figures')} /></div>}
    {u.role === 'admin' && <div className="list"><Item href="/quan-tri" icon="shield" text={t('Quản trị CHẠM', 'CHẠM admin')} /></div>}
    <section className="stack"><h2>{t('Tài khoản', 'Account')}</h2>
      <Sheet title={t('Thông tin của tôi', 'My details')} trigger={t('Sửa thông tin và địa chỉ', 'Edit details and address')}><Form action={saveProfile}><Field label={t('Họ tên', 'Full name')} name="name" defaultValue={u.name} autoComplete="name" /><Field label={t('Số điện thoại', 'Phone number')} name="phone" type="tel" defaultValue={u.phone ?? ''} autoComplete="tel" /><Field label="Email" name="email" type="email" defaultValue={u.email ?? ''} autoComplete="email" /><Select label={t('Tỉnh, thành phố', 'Province or city')} name="province" options={PROVINCES} empty={t('Chưa chọn', 'Not chosen')} defaultValue={u.province ?? ''} /><Field label={t('Địa chỉ nhận hàng', 'Delivery address')} name="address" defaultValue={u.address ?? ''} autoComplete="street-address" /><Password label={t('Mật khẩu hiện tại', 'Current password')} name="password" autoComplete="current-password" hint={t('Chỉ cần khi đổi số điện thoại hoặc email.', 'Only needed to change your phone number or email.')} /><Submit>{t('Lưu', 'Save')}</Submit></Form></Sheet>
      <Sheet title={t('Đổi mật khẩu', 'Change password')} trigger={t('Đổi mật khẩu', 'Change password')}><Form action={changePassword} reset><Password label={t('Mật khẩu hiện tại', 'Current password')} name="current" autoComplete="current-password" /><Password label={t('Mật khẩu mới', 'New password')} name="password" autoComplete="new-password" hint={t('Ít nhất 8 ký tự.', 'At least 8 characters.')} /><Submit>{t('Đổi mật khẩu', 'Change password')}</Submit></Form></Sheet>
      <Sheet title={t('Thiết bị đang đăng nhập', 'Signed-in devices')} trigger={t(`Thiết bị đang đăng nhập (${ss.length})`, `Signed-in devices (${ss.length})`)}><div className="stack">{ss.map((s) => <div key={s.id} className="between"><span><b className="b">{s.device}</b><span className="small muted" style={{ display: 'block' }}>{s.id === me?.sid ? t('Thiết bị này', 'This device') : t(`Đăng nhập ${ago(s.createdAt)}`, `Signed in ${ago(s.createdAt)}`)}</span></span>{s.id !== me?.sid && <ActButton action={logoutOther} hidden={{ sid: s.id }} className="btn alt sm">{t('Đăng xuất', 'Sign out')}</ActButton>}</div>)}{ss.length > 1 && <ActButton action={logoutOther} hidden={{}} className="btn bad">{t('Đăng xuất mọi thiết bị khác', 'Sign out all other devices')}</ActButton>}</div></Sheet>
      <ActButton action={logout} hidden={{}} className="btn full">{t('Đăng xuất', 'Sign out')}</ActButton></section>
    <section className="stack s small" style={{ justifyItems: 'center' }}><Link className="link" style={{ padding: 10 }} href="/bang-gia">{t('Bảng giá cho cơ sở', 'Workshop pricing')}</Link><Link className="link" style={{ padding: 10 }} href="/dieu-khoan">{t('Điều khoản và quyền riêng tư', 'Terms and privacy')}</Link>
      <Sheet title={t('Xóa tài khoản?', 'Delete your account?')} trigger={t('Xóa tài khoản', 'Delete account')} className="btn bad sm"><p>{t('Tên, số điện thoại, email và địa chỉ của bạn sẽ bị xóa. Tủ đồ không còn đứng tên bạn. Việc này không hoàn lại được.', 'Your name, phone, email and address will be removed and your collection will no longer be in your name. This cannot be undone.')}</p><Form action={deleteAccount}><Password label={t('Mật khẩu', 'Password')} name="password" autoComplete="current-password" /><Submit className="btn bad full">{t('Xóa vĩnh viễn', 'Delete forever')}</Submit></Form></Sheet></section>
  </div></main>;
}
