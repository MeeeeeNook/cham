import Link from 'next/link';
import { forgot } from '@/actions/account';
import { Auth } from '@/components/auth';
import { Field, Form, Submit } from '@/components/client';
import { getF, meta } from '@/lib/lang';
export const generateMetadata = meta('Quên mật khẩu', 'Forgot password');
export default async function Page() {
  const { t } = await getF();
  return <Auth title={t('Quên mật khẩu', 'Forgot password')} text={t('Nhập số điện thoại hoặc email đã đăng ký.', 'Enter the phone number or email you signed up with.')} foot={<Link className="link" href="/dang-nhap">{t('Quay lại đăng nhập', 'Back to sign in')}</Link>}><Form action={forgot}><Field label={t('Số điện thoại hoặc email', 'Phone number or email')} name="contact" autoComplete="username" autoCapitalize="none" /><Submit>{t('Gửi yêu cầu', 'Send request')}</Submit></Form></Auth>; }
