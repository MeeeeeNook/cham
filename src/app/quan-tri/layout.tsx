import type { ReactNode } from 'react';
import { count, eq } from 'drizzle-orm';
import { Tabs } from '@/components/client';
import { db, reports, subscriptions, workshops } from '@/db';
import { pageAdmin } from '@/lib/auth';
export default async function Layout({ children }: { children: ReactNode }) {
  await pageAdmin();
  const [[w], [s], [r]] = await Promise.all([db.select({ n: count() }).from(workshops).where(eq(workshops.status, 'pending')), db.select({ n: count() }).from(subscriptions).where(eq(subscriptions.status, 'pending')), db.select({ n: count() }).from(reports).where(eq(reports.status, 'open'))]);
  return <>{children}<Tabs label="Quản trị" items={[{ href: '/quan-tri', icon: 'chart', text: 'Tổng quan', exact: true }, { href: '/quan-tri/co-so', icon: 'store', text: 'Cơ sở', badge: w.n }, { href: '/quan-tri/goi', icon: 'pass', text: 'Gói', badge: s.n }, { href: '/quan-tri/bao-cao', icon: 'warn', text: 'Báo cáo', badge: r.n }, { href: '/quan-tri/them', icon: 'more', text: 'Thêm' }]} /></>;
}
