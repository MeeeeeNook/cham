import Link from 'next/link';
import { redirect } from 'next/navigation';
import { register } from '@/actions/account';
import { Auth } from '@/components/auth';
import { Field, Form, Password, Submit } from '@/components/client';
import { getUser, safeNext } from '@/lib/auth';
import { one, type SP } from '@/lib/query';
import { getF, meta } from '@/lib/lang';
export const generateMetadata = meta('Đăng ký', 'Sign up');
export default async function Page({ searchParams }: { searchParams: SP }) {
  const { t } = await getF();
  const tiep = safeNext(one((await searchParams).tiep));
  const shop = tiep.startsWith('/xuong');
  if (await getUser()) redirect(tiep);
  return <Auth title={t('Tạo tài khoản', 'Create account')} text={shop ? t('Bước 1 trên 2. Tạo tài khoản, sau đó khai hồ sơ cơ sở.', 'Step 1 of 2. Create an account, then tell us about your workshop.') : t('Giữ đồ trong tủ đồ, đặt mua và nhận báo khi tem bị thu hồi.', 'Keep your pieces in one place, order, and hear if a tag is recalled.')} foot={<p>{t('Đã có tài khoản?', 'Have an account?')} <Link className="link b" href={`/dang-nhap?tiep=${encodeURIComponent(tiep)}`}>{t('Đăng nhập', 'Sign in')}</Link></p>}><Form action={register} hidden={{ tiep }}><Field label={t('Họ tên', 'Full name')} name="name" autoComplete="name" /><Field label={t('Số điện thoại hoặc email', 'Phone number or email')} name="contact" autoComplete="username" autoCapitalize="none" autoCorrect="off" spellCheck={false} /><Password label={t('Mật khẩu', 'Password')} name="password" autoComplete="new-password" hint={t('Ít nhất 8 ký tự.', 'At least 8 characters.')} /><label className="row top small"><input type="checkbox" name="agree" style={{ width: 22, height: 22, flex: 'none', accentColor: 'var(--cham)' }} /><span>{t('Tôi đồng ý với', 'I agree to the')} <Link className="link" href="/dieu-khoan">{t('điều khoản và quyền riêng tư', 'terms and privacy policy')}</Link>.</span></label><Submit busy={t('Đang tạo…', 'Creating…')}>{t('Tạo tài khoản', 'Create account')}</Submit></Form></Auth>;
}
