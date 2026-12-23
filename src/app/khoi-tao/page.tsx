import { notFound } from 'next/navigation';
import { setupAdmin } from '@/actions/account';
import { Auth } from '@/components/auth';
import { Field, Form, Password, Submit } from '@/components/client';
import { setupOpen } from '@/lib/setup';
export const metadata = { title: 'Khởi tạo', robots: { index: false } };
export default async function Page() {
  if (!(await setupOpen())) notFound();
  return <Auth title="Nhận quyền quản trị" text="Mỗi mã dùng một lần. Đã có tài khoản thì nhập đúng số điện thoại hoặc email và mật khẩu đang dùng."><Form action={setupAdmin}><Field label="Mã khởi tạo" name="token" autoComplete="off" autoCapitalize="none" autoCorrect="off" /><Field label="Họ tên" name="name" autoComplete="name" /><Field label="Số điện thoại hoặc email" name="contact" autoComplete="username" autoCapitalize="none" /><Password label="Mật khẩu" name="password" autoComplete="new-password" hint="Tài khoản mới thì tự đặt, ít nhất 8 ký tự." /><Submit>Nhận quyền quản trị</Submit></Form></Auth>;
}
