import Link from 'next/link';
import { redirect } from 'next/navigation';
import { login } from '@/actions/account';
import { Auth } from '@/components/auth';
import { Field, Form, Password, Submit } from '@/components/client';
import { getUser, safeNext } from '@/lib/auth';
import { one, type SP } from '@/lib/query';
export const metadata = { title: 'Đăng nhập' };
export default async function Page({ searchParams }: { searchParams: SP }) {
  const tiep = safeNext(one((await searchParams).tiep));
  if (await getUser()) redirect(tiep);
  return <Auth title="Đăng nhập" foot={<><p>Chưa có tài khoản? <Link className="link b" href={`/dang-ky?tiep=${encodeURIComponent(tiep)}`}>Đăng ký</Link></p><Link className="muted small" style={{ padding: 10 }} href="/kham-pha">Xem trước, đăng nhập sau</Link></>}><Form action={login} hidden={{ tiep }}><Field label="Số điện thoại hoặc email" name="contact" autoComplete="username" autoCapitalize="none" autoCorrect="off" spellCheck={false} /><Password label="Mật khẩu" name="password" autoComplete="current-password" /><Link className="link small" style={{ justifySelf: 'end', padding: '6px 0' }} href="/quen-mat-khau">Quên mật khẩu?</Link><Submit busy="Đang vào…">Đăng nhập</Submit></Form></Auth>;
}
