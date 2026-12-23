import type { ReactNode } from 'react';
import { and, count, eq, isNull } from 'drizzle-orm';
import { Tabs } from '@/components/client';
import { db, notifications } from '@/db';
import { getUser } from '@/lib/auth';
import { getF } from '@/lib/lang';

export default async function Layout({ children }: { children: ReactNode }) {
  const { t } = await getF(), u = await getUser();
  const [{ n }] = u ? await db.select({ n: count() }).from(notifications).where(and(eq(notifications.userId, u.id), isNull(notifications.readAt))) : [{ n: 0 }];
  return <>
    {children}
    <Tabs label={t('Chính', 'Main')} items={[
      { href: '/kham-pha', icon: 'home', text: t('Khám phá', 'Explore') }, { href: '/lang-nghe', icon: 'store', text: t('Làng nghề', 'Villages') }, { href: '/quet', icon: 'scan', text: t('Quét tem', 'Scan'), main: true },
      { href: '/tu-do', icon: 'box', text: t('Tủ đồ', 'Collection') }, { href: '/tai-khoan', icon: 'user', text: t('Tôi', 'Me'), badge: n },
    ]} />
  </>;
}
