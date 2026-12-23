import Link from 'next/link';
import { forgot } from '@/actions/account';
import { Auth } from '@/components/auth';
import { Field, Form, Submit } from '@/components/client';
import { safeNext } from '@/lib/auth';
import { one, type SP } from '@/lib/query';
import { getF, meta } from '@/lib/lang';
export const generateMetadata = meta('Quên mật khẩu', 'Forgot password');
export default async function Page({ searchParams }: { searchParams: SP }) {
  const { t } = await getF(), tiep = safeNext(one((await searchParams).tiep));
  return <Auth title={t('Quên mật khẩu', 'Forgot password')} text={t('Nhập số điện thoại hoặc email đã đăng ký.', 'Enter the phone number or email you signed up with.')} foot={<Link className="link" href={`/dang-nhap?tiep=${encodeURIComponent(tiep)}`}>{t('Quay lại đăng nhập', 'Back to sign in')}</Link>}><Form action={forgot} hidden={{ tiep }}><Field label={t('Số điện thoại hoặc email', 'Phone number or email')} name="contact" autoComplete="username" autoCapitalize="none" /><Submit>{t('Gửi yêu cầu', 'Send request')}</Submit></Form></Auth>; }
