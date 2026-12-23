import type { ReactNode } from 'react';
import { count, eq } from 'drizzle-orm';
import Link from 'next/link';
import { Portal } from '@/components/portal';
import { LangProvider } from '@/components/lang';
import { db, products, reports, subscriptions, workshops } from '@/db';
import { pageAdmin } from '@/lib/auth';
export default async function Layout({ children }: { children: ReactNode }) {
  const u = await pageAdmin();
  const [[p], [w], [s], [r]] = await Promise.all([db.select({ n: count() }).from(products).where(eq(products.status, 'pending')), db.select({ n: count() }).from(workshops).where(eq(workshops.status, 'pending')), db.select({ n: count() }).from(subscriptions).where(eq(subscriptions.status, 'pending')), db.select({ n: count() }).from(reports).where(eq(reports.status, 'open'))]);
  const home = { href: '/quan-tri', icon: 'chart', text: 'Tổng quan', exact: true }, cs = { href: '/quan-tri/co-so', icon: 'store', text: 'Cơ sở', badge: w.n }, sp = { href: '/quan-tri/san-pham', icon: 'box', text: 'Sản phẩm', badge: p.n }, goi = { href: '/quan-tri/goi', icon: 'pass', text: 'Gói', badge: s.n };
  return <LangProvider lang="vi"><Portal home="/quan-tri" title="Quản trị" sub={u.name} groups={[{ items: [home, cs, sp, goi, { href: '/quan-tri/bao-cao', icon: 'warn', text: 'Báo cáo', badge: r.n }] }, { t: 'Dữ liệu', items: [{ href: '/quan-tri/nguoi-dung', icon: 'user', text: 'Người dùng' }, { href: '/quan-tri/nfc', icon: 'light', text: 'Chip NFC' }, { href: '/quan-tri/lang-nghe', icon: 'home', text: 'Làng nghề' }] }, { t: 'Hệ thống', items: [{ href: '/quan-tri/danh-ba', icon: 'grid', text: 'Danh bạ trang' }, { href: '/quan-tri/ket-noi', icon: 'share', text: 'Kết nối dịch vụ' }, { href: '/quan-tri/cai-dat', icon: 'shield', text: 'Cài đặt' }] }]}
    tabs={[home, cs, sp, goi, { href: '/quan-tri/them', icon: 'more', text: 'Thêm', badge: r.n }]} foot={<><a href="/quan-tri/so-tay">Sổ tay vận hành (PDF)</a><Link href="/kham-pha">Mở ứng dụng</Link></>}>{children}</Portal></LangProvider>;
}
