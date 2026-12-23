import type { ReactNode } from 'react';
import Link from 'next/link';
import { LangProvider } from '@/components/lang';
import { Portal } from '@/components/portal';
import { pageWorkshop } from '@/lib/auth';
import { planOf } from '@/lib/passport';
import { num } from '@/lib/format';
export default async function Layout({ children, params }: { children: ReactNode; params: Promise<{ slug: string }> }) {
  const { workshop: w, user } = await pageWorkshop((await params).slug), plan = await planOf(w.id), b = `/xuong/${w.slug}`;
  const home = { href: b, icon: 'home', text: 'Tổng quan', exact: true }, sp = { href: `${b}/san-pham`, icon: 'box', text: 'Sản phẩm' }, hc = { href: `${b}/ho-chieu`, icon: 'pass', text: 'Hộ chiếu, tem' }, tk = { href: `${b}/thong-ke`, icon: 'chart', text: 'Thống kê' };
  return <LangProvider lang="vi"><Portal home={b} title={w.name} sub={`Gói ${plan.name}${plan.limit < 1e6 ? `, còn ${num(plan.left)} tem` : ''}`}
    groups={[{ items: [home, sp, hc, tk] }, { t: 'Xưởng', items: [{ href: `${b}/ho-so`, icon: 'store', text: 'Hồ sơ xưởng' }, { href: `${b}/nghe-nhan`, icon: 'user', text: 'Nghệ nhân' }, { href: `${b}/thanh-vien`, icon: 'plus', text: 'Thành viên' }, { href: `${b}/goi`, icon: 'order', text: 'Gói' }] }]}
    tabs={[home, sp, { ...hc, text: 'Hộ chiếu', main: true }, tk, { href: `${b}/them`, icon: 'more', text: 'Thêm' }]}
    foot={<><span>{user.name}</span>{w.status === 'approved' && <Link href={`/co-so/${w.slug}`}>Trang khách nhìn thấy</Link>}<Link href="/tai-khoan">Tài khoản</Link></>}>{children}</Portal></LangProvider>;
}
