import { resetPassword } from '@/actions/account';
import { Auth } from '@/components/auth';
import { Form, Password, Submit } from '@/components/client';
import { safeNext } from '@/lib/auth';
import { one, type SP } from '@/lib/query';
import { getF, meta } from '@/lib/lang';
export const generateMetadata = meta('Đặt mật khẩu mới', 'Set a new password', { robots: { index: false }, referrer: 'no-referrer' as const });
export default async function Page({ params, searchParams }: { params: Promise<{ token: string }>; searchParams: SP }) {
  const { t } = await getF(), tiep = safeNext(one((await searchParams).tiep));
  return <Auth title={t('Đặt mật khẩu mới', 'Set a new password')} text={t('Các thiết bị đang đăng nhập sẽ bị đăng xuất.', 'All signed-in devices will be signed out.')}><Form action={resetPassword} hidden={{ token: (await params).token, tiep }}><Password label={t('Mật khẩu mới', 'New password')} name="password" autoComplete="new-password" hint={t('Ít nhất 8 ký tự.', 'At least 8 characters.')} /><Submit>{t('Lưu và đăng nhập', 'Save and sign in')}</Submit></Form></Auth>; }
