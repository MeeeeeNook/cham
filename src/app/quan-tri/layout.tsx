import type { Metadata } from 'next';
import type { ReactNode } from 'react';
import { and, count, eq, gt, isNotNull, or } from 'drizzle-orm';
import Link from 'next/link';
import '../site.css';
import { Portal } from '@/components/portal';
import { LangProvider } from '@/components/lang';
import { comments, db, posts, products, reports, subscriptions, workshops } from '@/db';
import { pageAdmin } from '@/lib/auth';
export const metadata: Metadata = { manifest: '/icon-quan-tri.webmanifest', appleWebApp: { capable: true, title: 'CHẠM Quản trị', statusBarStyle: 'default' } };
export default async function Layout({ children }: { children: ReactNode }) {
  const u = await pageAdmin();
  const [[c], [p], [w], [s], [r], [cm]] = await Promise.all([db.select({ n: count() }).from(posts).where(eq(posts.status, 'pending')), db.select({ n: count() }).from(products).where(eq(products.status, 'pending')), db.select({ n: count() }).from(workshops).where(or(eq(workshops.status, 'pending'), isNotNull(workshops.pending))), db.select({ n: count() }).from(subscriptions).where(eq(subscriptions.status, 'pending')), db.select({ n: count() }).from(reports).where(eq(reports.status, 'open')), db.select({ n: count() }).from(comments).where(and(gt(comments.flags, 0), eq(comments.hidden, false)))]);
  const home = { href: '/quan-tri', icon: 'chart', text: 'Tổng quan', exact: true }, cs = { href: '/quan-tri/co-so', icon: 'store', text: 'Nhà bán', badge: w.n }, sp = { href: '/quan-tri/san-pham', icon: 'box', text: 'Sản phẩm', badge: p.n }, goi = { href: '/quan-tri/goi', icon: 'pass', text: 'Gói cước', badge: s.n };
  return <LangProvider lang="vi"><Portal home="/quan-tri" title="Quản trị" sub={u.name} groups={[{ items: [home, cs, sp, goi, { href: '/quan-tri/noi-dung', icon: 'order', text: 'Bài viết', badge: c.n }, { href: '/quan-tri/binh-luan', icon: 'chat', text: 'Bình luận', badge: cm.n }, { href: '/quan-tri/bao-cao', icon: 'warn', text: 'Báo cáo', badge: r.n }] }, { t: 'Dữ liệu', items: [{ href: '/quan-tri/nguoi-dung', icon: 'user', text: 'Người dùng' }, { href: '/quan-tri/nfc', icon: 'light', text: 'Chip NFC' }, { href: '/quan-tri/lang-nghe', icon: 'home', text: 'Làng nghề' }] }, { t: 'Hệ thống', items: [{ href: '/quan-tri/nhat-ky', icon: 'clock', text: 'Nhật ký' }, { href: '/quan-tri/danh-ba', icon: 'grid', text: 'Danh bạ trang' }, { href: '/quan-tri/ket-noi', icon: 'share', text: 'Kết nối dịch vụ' }, { href: '/quan-tri/cai-dat', icon: 'shield', text: 'Cài đặt' }] }]}
    tabs={[home, cs, sp, goi, { href: '/quan-tri/them', icon: 'more', text: 'Thêm', badge: r.n + c.n + cm.n }]} foot={<><a href="/giai-thich-cham.pdf">Giải thích toàn bộ web (PDF)</a><Link href="/">Về trang chủ CHẠM</Link></>}>{children}</Portal></LangProvider>;
}
