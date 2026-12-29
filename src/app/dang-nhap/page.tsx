import Link from 'next/link';
import { redirect } from 'next/navigation';
import { login } from '@/actions/account';
import { Auth } from '@/components/auth';
import { Field, Form, Password, Submit } from '@/components/client';
import { getUser, safeNext } from '@/lib/auth';
import { one, type SP } from '@/lib/query';
import { getF, meta } from '@/lib/lang';
export const generateMetadata = meta('Đăng nhập', 'Sign in');
export default async function Page({ searchParams }: { searchParams: SP }) {
  const { t } = await getF();
  const tiep = safeNext(one((await searchParams).tiep));
  const shop = tiep.startsWith('/xuong'), admin = tiep.startsWith('/quan-tri');
  // Tài khoản xem thử chỉ đọc, chưa phải tài khoản của khách.
  const u = await getUser();
  if (u && !u.guest) redirect(tiep);
  return <Auth title={admin ? 'Quản trị' : shop ? t('Xưởng của tôi', 'My workshop') : t('Đăng nhập', 'Sign in')} text={admin ? 'Đăng nhập bằng tài khoản quản trị viên.' : shop ? t('Ghi chip, in tem và quản lý kho của xưởng.', 'Write chips, print tags and manage your stock.') : undefined} foot={admin ? undefined : <><p>{t('Chưa có tài khoản?', 'No account yet?')} <Link className="link b" href={`/dang-ky?tiep=${encodeURIComponent(tiep)}`}>{t('Đăng ký', 'Sign up')}</Link></p><Link className="muted small" style={{ padding: 10 }} href="/">{t('Xem trước, đăng nhập sau', 'Look around first')}</Link></>}><Form action={login} hidden={{ tiep }}><Field label={t('Số điện thoại hoặc email', 'Phone number or email')} name="contact" autoComplete="username" autoCapitalize="none" autoCorrect="off" spellCheck={false} /><Password label={t('Mật khẩu', 'Password')} name="password" autoComplete="current-password" /><Link className="link small" style={{ justifySelf: 'end', padding: '6px 0' }} href={`/quen-mat-khau${tiep === '/' ? '' : `?tiep=${encodeURIComponent(tiep)}`}`}>{t('Quên mật khẩu?', 'Forgot password?')}</Link><Submit busy={t('Đang vào…', 'Signing in…')}>{t('Đăng nhập', 'Sign in')}</Submit></Form></Auth>;
}
