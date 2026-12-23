'use client';
import { useF } from '@/components/lang';
import Link from 'next/link';
import { usePathname, useRouter } from 'next/navigation';
import { useEffect, type ReactNode } from 'react';
import { Tabs } from './client';
import { Icon, Seal } from './icon';
import { LangMenu } from './site-nav';
export type Nav = { href: string; icon: string; text: string; badge?: number; exact?: boolean };
/** Máy tính: thanh bên. Điện thoại: năm nút dưới màn hình. */
export function Portal({ home, title, sub, groups, tabs, foot, children }: { home: string; title: string; sub: string; groups: { t?: string; items: Nav[] }[]; tabs: (Nav & { main?: boolean })[]; foot: ReactNode; children: ReactNode }) {
  const { T } = useF();
  const path = usePathname();
  return <div className="portal"><aside className="side"><Link href={home} className="logo"><Seal />{T("CHẠM")}</Link><div className="who"><b>{title}</b><span>{sub}</span></div>
    {groups.map((g, i) => <nav key={i} aria-label={g.t ?? T("Chính")}>{g.t && <span className="gt">{g.t}</span>}{g.items.map((n) => <Link key={n.href} href={n.href} prefetch={false} aria-current={(n.exact ? path === n.href : path === n.href || path.startsWith(n.href + '/')) ? 'page' : undefined}><Icon n={n.icon} s={21} />{n.text}{!!n.badge && <span className="dot">{n.badge}</span>}</Link>)}</nav>)}
    <div className="sf"><LangMenu up />{foot}</div></aside><div className="pmain">{children}</div><Tabs label={title} items={tabs} /></div>;
}
/** Tự lấy số mới khi trang đang mở trước mắt. */
export function Fresh({ every = 20 }: { every?: number }) {
  const r = useRouter();
  useEffect(() => { const t = setInterval(() => { if (!document.hidden) r.refresh(); }, every * 1000); return () => clearInterval(t); }, [r, every]);
  return null;
}
