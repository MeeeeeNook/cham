import type { ReactNode } from 'react';
import { count, eq, and, isNull, sum } from 'drizzle-orm';
import { Tabs } from '@/components/client';
import { cartItems, db, notifications } from '@/db';
import { getUser } from '@/lib/auth';

export default async function Layout({ children }: { children: ReactNode }) {
  const u = await getUser();
  const [[n], [c]] = u ? await Promise.all([
    db.select({ n: count() }).from(notifications).where(and(eq(notifications.userId, u.id), isNull(notifications.readAt))),
    db.select({ n: sum(cartItems.qty) }).from(cartItems).where(eq(cartItems.userId, u.id)),
  ]) : [[{ n: 0 }], [{ n: '0' }]];
  return <>
    {children}
    <Tabs label="Chính" items={[
      { href: '/kham-pha', icon: 'home', text: 'Khám phá' }, { href: '/tim', icon: 'shop', text: 'Chợ', badge: Number(c.n) || 0 }, { href: '/quet', icon: 'scan', text: 'Quét tem', main: true },
      { href: '/tu-do', icon: 'box', text: 'Tủ đồ' }, { href: '/tai-khoan', icon: 'user', text: 'Tôi', badge: n.n },
    ]} />
  </>;
}
