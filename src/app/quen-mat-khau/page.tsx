import Link from 'next/link';
import { forgot } from '@/actions/account';
import { Auth } from '@/components/auth';
import { Field, Form, Submit } from '@/components/client';
export const metadata = { title: 'Quên mật khẩu' };
export default function Page() { return <Auth title="Quên mật khẩu" text="Nhập số điện thoại hoặc email đã đăng ký." foot={<Link className="link" href="/dang-nhap">Quay lại đăng nhập</Link>}><Form action={forgot}><Field label="Số điện thoại hoặc email" name="contact" autoComplete="username" autoCapitalize="none" /><Submit>Gửi yêu cầu</Submit></Form></Auth>; }
