import Link from 'next/link';
import { getF } from '@/lib/lang';
import { Seal } from './icon';
import { LangSwitch } from './lang';
/** Đầu trang và chân trang chung của ba trang giới thiệu. */
export async function WebTop({ at }: { at: 'mua' | 'xuong' }) {
  const { t } = await getF();
  return <header className="w-top w-in"><Link className="logo" href="/"><Seal />CHẠM</Link>
    <nav aria-label={t('Trang giới thiệu', 'Site')}><Link href="/" aria-current={at === 'mua' ? 'page' : undefined}>{t('Người mua', 'Buyers')}</Link><Link href="/xuong" aria-current={at === 'xuong' ? 'page' : undefined}>{t('Chủ cơ sở', 'Workshops')}</Link><a href="/hoi-dong">{t('Về dự án', 'About the project')}</a></nav>
    <div className="end">{at === 'mua' ? <LangSwitch className="btn alt sm" /> : <Link className="btn ghost sm" href="/dang-nhap?tiep=/xuong">Đăng nhập</Link>}</div></header>;
}
export async function WebFoot() {
  const { t } = await getF();
  return <footer className="w-foot"><div className="w-in cols"><div className="stack s"><Link className="logo" href="/"><Seal />CHẠM</Link><p className="muted">{t('Hộ chiếu số cho hàng thủ công Việt Nam.', 'Digital passports for Vietnamese handicrafts.')}</p></div>
    <div><b className="t">{t('Dành cho', 'For')}</b><Link href="/">{t('Người mua', 'Buyers')}</Link><Link href="/xuong">{t('Chủ cơ sở', 'Workshops')}</Link><a href="/hoi-dong">{t('Hội đồng cuộc thi', 'The jury')}</a></div>
    <div><b className="t">{t('Ứng dụng', 'App')}</b><Link href="/quet">{t('Quét tem', 'Scan a tag')}</Link><Link href="/kham-pha">{t('Khám phá', 'Explore')}</Link><Link href="/dieu-khoan">{t('Điều khoản, quyền riêng tư', 'Terms and privacy')}</Link></div></div></footer>;
}
