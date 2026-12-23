import type { ReactNode } from 'react';
import { and, count, eq } from 'drizzle-orm';
import { Tabs } from '@/components/client';
import { LangProvider } from '@/components/lang';
import { db, orders } from '@/db';
import { pageWorkshop } from '@/lib/auth';
export default async function Layout({ children, params }: { children: ReactNode; params: Promise<{ slug: string }> }) {
  const { workshop: w } = await pageWorkshop((await params).slug);
  const [{ n }] = await db.select({ n: count() }).from(orders).where(and(eq(orders.workshopId, w.id), eq(orders.status, 'pending')));
  const b = `/xuong/${w.slug}`;
  return <LangProvider lang="vi">{children}<Tabs label="Cơ sở" items={[{ href: b, icon: 'home', text: 'Tổng quan', exact: true }, { href: `${b}/san-pham`, icon: 'box', text: 'Sản phẩm' }, { href: `${b}/ho-chieu`, icon: 'pass', text: 'Hộ chiếu', main: true }, { href: `${b}/don`, icon: 'order', text: 'Đơn hàng', badge: n }, { href: `${b}/them`, icon: 'more', text: 'Thêm' }]} /></LangProvider>;
}
