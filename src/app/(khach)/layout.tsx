import type { ReactNode } from 'react';
import { count, eq, and, isNull, sum } from 'drizzle-orm';
import { Tabs } from '@/components/client';
import { cartItems, db, notifications } from '@/db';
import { getUser } from '@/lib/auth';
import { getF } from '@/lib/lang';

export default async function Layout({ children }: { children: ReactNode }) {
  const { t } = await getF();
  const u = await getUser();
  const [[n], [c]] = u ? await Promise.all([
    db.select({ n: count() }).from(notifications).where(and(eq(notifications.userId, u.id), isNull(notifications.readAt))),
    db.select({ n: sum(cartItems.qty) }).from(cartItems).where(eq(cartItems.userId, u.id)),
  ]) : [[{ n: 0 }], [{ n: '0' }]];
  return <>
    {children}
    <Tabs label={t('Chính', 'Main')} items={[
      { href: '/kham-pha', icon: 'home', text: t('Khám phá', 'Explore') }, { href: '/tim', icon: 'shop', text: t('Chợ', 'Market'), badge: Number(c.n) || 0 }, { href: '/quet', icon: 'scan', text: t('Quét tem', 'Scan'), main: true },
      { href: '/tu-do', icon: 'box', text: t('Tủ đồ', 'Collection') }, { href: '/tai-khoan', icon: 'user', text: t('Tôi', 'Me'), badge: n.n },
    ]} />
  </>;
}
