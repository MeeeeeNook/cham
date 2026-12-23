import { resetPassword } from '@/actions/account';
import { Auth } from '@/components/auth';
import { Form, Password, Submit } from '@/components/client';
export const metadata = { title: 'Đặt mật khẩu mới', robots: { index: false }, referrer: 'no-referrer' as const };
export default async function Page({ params }: { params: Promise<{ token: string }> }) { return <Auth title="Đặt mật khẩu mới" text="Các thiết bị đang đăng nhập sẽ bị đăng xuất."><Form action={resetPassword} hidden={{ token: (await params).token }}><Password label="Mật khẩu mới" name="password" autoComplete="new-password" hint="Ít nhất 8 ký tự." /><Submit>Lưu và đăng nhập</Submit></Form></Auth>; }
