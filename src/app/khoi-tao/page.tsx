import { count, eq } from 'drizzle-orm';
import { notFound } from 'next/navigation';
import { setupAdmin } from '@/actions/account';
import { Auth } from '@/components/auth';
import { Field, Form, Password, Submit } from '@/components/client';
import { db, users } from '@/db';
export const metadata = { title: 'Khởi tạo', robots: { index: false } };
export default async function Page() {
  const [{ n }] = await db.select({ n: count() }).from(users).where(eq(users.role, 'admin'));
  if (n || !process.env.SETUP_TOKEN) notFound();
  return <Auth title="Tạo quản trị viên đầu tiên" text="Trang này tự đóng sau khi tạo xong."><Form action={setupAdmin}><Field label="Mã khởi tạo" name="token" autoComplete="off" autoCapitalize="none" autoCorrect="off" /><Field label="Họ tên" name="name" autoComplete="name" /><Field label="Số điện thoại hoặc email" name="contact" autoComplete="username" autoCapitalize="none" /><Password label="Mật khẩu" name="password" autoComplete="new-password" hint="Ít nhất 8 ký tự." /><Submit>Tạo quản trị viên</Submit></Form></Auth>;
}
