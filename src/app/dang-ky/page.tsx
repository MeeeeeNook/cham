import Link from 'next/link';
import { redirect } from 'next/navigation';
import { register } from '@/actions/account';
import { Auth } from '@/components/auth';
import { Field, Form, Password, Submit } from '@/components/client';
import { getUser, safeNext } from '@/lib/auth';
import { one, type SP } from '@/lib/query';
export const metadata = { title: 'Đăng ký' };
export default async function Page({ searchParams }: { searchParams: SP }) {
  const tiep = safeNext(one((await searchParams).tiep));
  if (await getUser()) redirect(tiep);
  return <Auth title="Tạo tài khoản" text="Dùng chung cho người mua và cơ sở." foot={<p>Đã có tài khoản? <Link className="link b" href={`/dang-nhap?tiep=${encodeURIComponent(tiep)}`}>Đăng nhập</Link></p>}><Form action={register} hidden={{ tiep }}><Field label="Họ tên" name="name" autoComplete="name" /><Field label="Số điện thoại hoặc email" name="contact" autoComplete="username" autoCapitalize="none" autoCorrect="off" spellCheck={false} /><Password label="Mật khẩu" name="password" autoComplete="new-password" hint="Ít nhất 8 ký tự." /><label className="row top small"><input type="checkbox" name="agree" style={{ width: 22, height: 22, flex: 'none', accentColor: 'var(--cham)' }} /><span>Tôi đồng ý với <Link className="link" href="/dieu-khoan">điều khoản và quyền riêng tư</Link>.</span></label><Submit busy="Đang tạo…">Tạo tài khoản</Submit></Form></Auth>;
}
