import Link from 'next/link';
import { and, count, eq, isNull } from 'drizzle-orm';
import { cache } from 'react';
import { leavePreview, logout } from '@/actions/account';
import { db, members, notifications, workshops } from '@/db';
import { getUser } from '@/lib/auth';
import { isRealAdmin } from '@/lib/admin-role';
import { getF } from '@/lib/lang';
import { ActButton, Tabs } from './client';
import { Icon, Seal } from './icon';
import { LangMenu, NavLinks, Pop } from './site-nav';

export const hasDemo = cache(async () => (await db.select({ id: workshops.id }).from(workshops).where(eq(workshops.demo, true)).limit(1)).length > 0);
export async function PreviewBar() {
  const u = await getUser(), { t } = await getF();
  return u?.guest ? <div className="preview" role="status"><span>{t('Bạn đang xem thử khu quản lý của một xưởng. Xem được hết, chưa lưu được.', 'You are previewing a workshop portal. You can look at everything; nothing is saved.')}</span><ActButton action={leavePreview} hidden={{ to: '/dang-ky?tiep=/xuong/mo' }} className="btn sm">{t('Mở xưởng của tôi', 'Open my workshop')}</ActButton><ActButton action={leavePreview} hidden={{ to: '/xuong' }} className="btn alt sm">{t('Thoát', 'Leave')}</ActButton></div> : null;
}
export async function SiteTop() {
  const { t } = await getF(), u = await getUser();
  const [n, mine] = u ? await Promise.all([db.select({ n: count() }).from(notifications).where(and(eq(notifications.userId, u.id), isNull(notifications.readAt))).then((r) => r[0].n), db.select({ slug: workshops.slug, name: workshops.name }).from(members).innerJoin(workshops, eq(workshops.id, members.workshopId)).where(and(eq(members.userId,u.id),u.guest?eq(workshops.demo,true):undefined)).limit(3)]) : [0, []];
  return <><PreviewBar /><header className="tbar"><div className="wrap"><Link className="logo" href="/"><Seal s={30} />CHẠM</Link>
    <nav aria-label={t('Chính', 'Main')}><NavLinks also={{ '/san-pham': ['/p/'], '/kham-pha': ['/bai/'] }} items={[['/san-pham', t('Sản phẩm', 'Products')], ['/nha-ban', t('Nhà bán', 'Workshops')], ['/lang-nghe', t('Làng nghề', 'Craft villages')], ['/kham-pha', t('Khám phá', 'Explore')], ['/quet', t('Quét tem', 'Scan a tag')]]} /></nav>
    <form action="/tim" role="search" className="find inwrap"><input className="in" type="search" name="q" placeholder={t('Tìm món đồ, xưởng, bài viết', 'Search pieces, workshops, articles')} aria-label={t('Tìm', 'Search')} style={{ paddingRight: 40 }} /><button className="ic" aria-label={t('Tìm', 'Search')}><Icon n="search" s={18} /></button></form>
    <div className="end"><Link className="ic mb1" href="/tim" aria-label={t('Tìm', 'Search')}><Icon n="search" s={22} /></Link><LangMenu /><Pop className="pop mb1" title={t('Mở danh mục', 'Open the menu')} label={<Icon n="menu" s={22} />}>{([['/nha-ban', 'store', t('Nhà bán', 'Workshops')], ['/nghe-nhan', 'user', t('Nghệ nhân', 'Makers')], ['/lang-nghe', 'pin', t('Làng nghề', 'Craft villages')], ['/kham-pha/lich', 'clock', t('Lịch làng nghề', 'Craft calendar')], ['/nhan-dien', 'camera', t('Nhận diện bằng ảnh', 'Identify by photo')], ['/huong-dan', 'pass', t('Hướng dẫn', 'How it works')], ['/hoi-dap', 'help', t('Hỏi đáp', 'FAQ')], ['/xuong', 'box', t('Dành cho nhà bán', 'For workshops')]] as const).map(([h, i, x]) => <Link key={h} href={h}><Icon n={i} s={19} />{x}</Link>)}</Pop>
      {u ? <><Link className="ic" href="/thong-bao" aria-label={t(`Thông báo${n ? `, ${n} chưa đọc` : ''}`, `Notifications${n ? `, ${n} unread` : ''}`)}><Icon n="bell" s={21} />{n > 0 && <span className="dot">{n > 99 ? '99+' : n}</span>}</Link>
        <Pop title={t('Tài khoản', 'Account')} label={<span className="ava">{u.name.trim().split(' ').at(-1)![0].toUpperCase()}</span>}><Link href="/tu-do"><Icon n="box" s={19} />{t('Tủ đồ của tôi', 'My collection')}</Link><Link href="/yeu-thich"><Icon n="heart" s={19} />{t('Đã lưu', 'Saved')}</Link><Link href="/tin-nhan"><Icon n="mail" s={19} />{t('Tin nhắn với xưởng', 'Messages')}</Link><Link href="/viet"><Icon n="order" s={19} />{t('Bài viết của tôi', 'My posts')}</Link>{mine.map((w) => <Link key={w.slug} href={`/xuong/${w.slug}`}><Icon n="store" s={19} />{w.name}</Link>)}{isRealAdmin(u) && <a href="/quan-tri"><Icon n="shield" s={19} />{t('Quản trị', 'Admin')}</a>}<hr /><Link href="/tai-khoan"><Icon n="user" s={19} />{t('Tài khoản', 'Account')}</Link>{!u.guest && <ActButton action={logout} hidden={{}} className="">{t('Đăng xuất', 'Sign out')}</ActButton>}</Pop></>
        : <Link className="btn sm" href="/dang-nhap">{t('Đăng nhập', 'Sign in')}</Link>}</div></div></header></>;
}
export async function SiteFoot() {
  const { t } = await getF(), demo = await hasDemo();
  return <footer className="foot"><div className="wrap"><div className="cols"><div className="stack s" style={{ alignContent: 'start' }}><Link className="logo" href="/"><Seal s={30} />CHẠM</Link><p className="muted" style={{ maxWidth: '22em' }}>{t('Hộ chiếu số cho hàng thủ công Việt Nam. Mỗi món đồ có tên người làm ra nó.', 'Digital passports for Vietnamese handicrafts. Every piece carries its maker’s name.')}</p></div>
    <div><b className="t">{t('Xem', 'Browse')}</b><Link href="/san-pham">{t('Sản phẩm', 'Products')}</Link><Link href="/nha-ban">{t('Nhà bán', 'Workshops')}</Link><Link href="/nghe-nhan">{t('Nghệ nhân', 'Makers')}</Link><Link href="/lang-nghe">{t('Làng nghề', 'Craft villages')}</Link><Link href="/kham-pha">{t('Khám phá', 'Explore')}</Link><Link href="/kham-pha/lich">{t('Lịch làng nghề', 'Craft calendar')}</Link></div>
    <div><b className="t">{t('Kiểm tra', 'Check')}</b><Link href="/quet">{t('Quét tem', 'Scan a tag')}</Link><Link href="/nhan-dien">{t('Nhận diện bằng ảnh', 'Identify by photo')}</Link><Link href="/tem-mau">{t('Tem để quét thử', 'Tags to try')}</Link><Link href="/bao-cao">{t('Báo tem đáng ngờ', 'Report a tag')}</Link></div>
    <div><b className="t">{t('Nhà bán', 'Workshops')}</b><Link href="/xuong">{t('Mở xưởng trên CHẠM', 'Sell with CHẠM')}</Link><Link href="/xuong#gia">{t('Bảng giá', 'Pricing')}</Link><Link href="/huong-dan/xuong">{t('Sổ tay cho xưởng', 'Workshop handbook')}</Link></div>
    <div><b className="t">CHẠM</b><Link href="/ve-cham">{t('Giới thiệu', 'About')}</Link><Link href="/huong-dan">{t('Hướng dẫn', 'How it works')}</Link><Link href="/hoi-dap">{t('Hỏi đáp', 'FAQ')}</Link><Link href="/lien-he">{t('Liên hệ', 'Contact')}</Link><Link href="/dieu-khoan">{t('Điều khoản', 'Terms and privacy')}</Link></div></div>
    <div className="low"><span>© 2026 CHẠM</span>{demo && <span>{t('Bản chạy thử trước ngày ra mắt, nội dung đang dùng dữ liệu minh họa.', 'Pre-launch preview, shown with illustrative content.')}</span>}</div></div></footer>;
}
export async function SiteTabs() {
  const { t } = await getF();
  return <Tabs label={t('Chính', 'Main')} items={[{ href: '/', icon: 'home', text: t('Trang chủ', 'Home'), exact: true }, { href: '/san-pham', icon: 'store', text: t('Sản phẩm', 'Products') }, { href: '/quet', icon: 'scan', text: t('Quét tem', 'Scan'), main: true }, { href: '/kham-pha', icon: 'grid', text: t('Khám phá', 'Explore') }, { href: '/tu-do', icon: 'box', text: t('Tủ đồ', 'Collection') }]} />;
}
/** Khung chung: đầu trang, nội dung, chân trang, thanh nút trên điện thoại. */
export async function Site({ children }: { children: React.ReactNode }) { const { t } = await getF(); return <div className="site"><a className="skip-link" href="#cham-main-content">{t("Bỏ qua đầu trang, đến nội dung", "Skip to main content")}</a><SiteTop /><div id="cham-main-content" tabIndex={-1} className="mainw">{children}</div><SiteFoot /><SiteTabs /></div>; }
