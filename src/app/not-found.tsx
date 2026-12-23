import Link from 'next/link';
import { Auth } from '@/components/auth';
import { getF } from '@/lib/lang';
export default async function NotFound() {
  const { t } = await getF();
  return <Auth title={t('Không có trang này', 'Page not found')} text={t('Đường dẫn sai, hoặc bạn không có quyền xem.', 'The link is wrong, or you do not have access.')}><Link className="btn" href="/kham-pha">{t('Về trang chính', 'Go to the home page')}</Link><Link className="btn alt" href="/quet">{t('Quét tem', 'Scan')}</Link></Auth>; }
