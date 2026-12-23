import type { ReactNode } from 'react';
import { count, eq } from 'drizzle-orm';
import { Tabs } from '@/components/client';
import { LangProvider } from '@/components/lang';
import { db, products, reports, subscriptions, workshops } from '@/db';
import { pageAdmin } from '@/lib/auth';
export default async function Layout({ children }: { children: ReactNode }) {
  await pageAdmin();
  const [[p], [w], [s], [r]] = await Promise.all([db.select({ n: count() }).from(products).where(eq(products.status, 'pending')), db.select({ n: count() }).from(workshops).where(eq(workshops.status, 'pending')), db.select({ n: count() }).from(subscriptions).where(eq(subscriptions.status, 'pending')), db.select({ n: count() }).from(reports).where(eq(reports.status, 'open'))]);
  return <LangProvider lang="vi">{children}<Tabs label="Quản trị" items={[{ href: '/quan-tri', icon: 'chart', text: 'Tổng quan', exact: true }, { href: '/quan-tri/co-so', icon: 'store', text: 'Cơ sở', badge: w.n }, { href: '/quan-tri/san-pham', icon: 'box', text: 'Sản phẩm', badge: p.n }, { href: '/quan-tri/goi', icon: 'pass', text: 'Gói', badge: s.n }, { href: '/quan-tri/them', icon: 'more', text: 'Thêm', badge: r.n }]} /></LangProvider>;
}
