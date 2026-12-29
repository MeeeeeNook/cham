import { getF } from '@/lib/lang';
import type { Metadata } from 'next';
import type { ReactNode } from 'react';
import Link from 'next/link';
import '../../site.css';
import { and, count, eq, like, isNull, sql } from 'drizzle-orm';
import { Portal } from '@/components/portal';
import { PreviewBar } from '@/components/site';
import { claimRequests, db, inquiries, notifications } from '@/db';
import { pageWorkshop } from '@/lib/auth';
import { planOf } from '@/lib/passport';

export const metadata: Metadata = { manifest: '/icon-xuong.webmanifest', appleWebApp: { capable: true, title: 'CHẠM Xưởng', statusBarStyle: 'default' } };
export default async function Layout({ children, params }: { children: ReactNode; params: Promise<{ slug: string }> }) {
  const { T, t, num } = await getF();
  const { workshop: w, user } = await pageWorkshop((await params).slug), b = `/xuong/${w.slug}`;
  // Xem thử chỉ đếm những gì trang Khách hỏi cho xem, để hai con số khớp nhau.
  const [plan, [q], [c], [tb]] = await Promise.all([planOf(w.id), db.select({ n: count() }).from(inquiries).where(and(eq(inquiries.workshopId, w.id), eq(inquiries.status, 'new'), user.guest ? like(inquiries.contact, '%@cham.test') : undefined)), db.select({ n: count() }).from(claimRequests).where(and(eq(claimRequests.workshopId, w.id), eq(claimRequests.status, 'open'), user.guest ? sql`false` : undefined)), db.select({ n: count() }).from(notifications).where(and(eq(notifications.userId, user.id), isNull(notifications.readAt)))]);
  const home = { href: b, icon: 'home', text: T("Tổng quan"), exact: true }, sp = { href: `${b}/san-pham`, icon: 'box', text: T("Sản phẩm") }, hc = { href: `${b}/ho-chieu`, icon: 'pass', text: T("Hộ chiếu, tem") }, tk = { href: `${b}/thong-ke`, icon: 'chart', text: T("Thống kê") }, kho = { href: `${b}/kho`, icon: 'stock', text: t('Kho hàng', 'Stock') }, chip = { href: `${b}/ghi-chip`, icon: 'light', text: t('Ghi chip NFC', 'Write NFC chips') }, quet = { href: `${b}/kho/quet`, icon: 'scan', text: t('Quét', 'Scan'), main: true }, kh = { href: `${b}/khach-hoi`, icon: 'chat', text: T("Khách hỏi"), badge: q.n + c.n };
  return <><PreviewBar /><Portal home={b} title={w.name} sub={plan.limit < 1e6 ? T("Gói {0}, còn {1} hộ chiếu", plan.name, num(plan.left)) : T("Gói {0}", plan.name)}
    groups={[{ items: [home, kho, hc, chip, sp, kh, tk] }, { t: T("Nội dung"), items: [{ href: `${b}/ho-so`, icon: 'store', text: T("Trang của xưởng") }, { href: `${b}/nghe-nhan`, icon: 'user', text: T("Nghệ nhân") }, { href: `${b}/bai-viet`, icon: 'order', text: T("Bài viết") }] }, { t: T("Quản lý"), items: [{ href: `${b}/thanh-vien`, icon: 'plus', text: T("Thành viên") }, { href: `${b}/goi`, icon: 'light', text: T("Gói cước") }, { href: '/thong-bao', icon: 'bell', text: T("Thông báo"), badge: tb.n }, { href: `${b}/tro-giup`, icon: 'help', text: T("Cần giúp") }] }]}
    tabs={[{ ...home, text: t('Trang chính', 'Home') }, { ...kho, text: t('Kho', 'Stock') }, quet, { ...hc, icon: 'qr', text: t('Tem', 'Tags') }, { href: `${b}/them`, icon: 'more', text: T("Thêm"), badge: tb.n + kh.badge }]}
    foot={<><span>{user.name}</span>{w.status === 'approved' && <Link href={`/nha-ban/${w.slug}`}>{T("Trang khách nhìn thấy")}</Link>}<Link href="/">{T("Về trang chủ CHẠM")}</Link></>}>{children}</Portal></>;
}
