import { eq } from 'drizzle-orm';
import { saveSettings } from '@/actions/admin';
import { Field, Form, Select, Submit } from '@/components/client';
import { Demo } from '@/components/demo';
import { Bar } from '@/components/ui';
import { db, workshops } from '@/db';
import { pageAdmin } from '@/lib/auth';
import { mailReady } from '@/lib/mail';
import { platform } from '@/lib/settings';
import { BANKS } from '@/lib/vietqr';
export const metadata = { title: 'Cài đặt' };
export default async function Page() {
  await pageAdmin();
  const [p, d] = await Promise.all([platform(), db.select({ id: workshops.id }).from(workshops).where(eq(workshops.demo, true)).limit(1)]);
  return <main className="page"><Bar title="Cài đặt" back="/quan-tri/them" /><div className="stack l"><section className="card"><Form action={saveSettings}><h2>Tài khoản thu tiền gói</h2><p className="muted">Hiện trong mã VietQR khi cơ sở đăng ký gói.</p><Select label="Ngân hàng" name="bank_bin" options={BANKS} empty="Chưa đặt" defaultValue={p.bankBin} /><Field label="Số tài khoản" name="bank_account" defaultValue={p.bankAccount} inputMode="numeric" autoComplete="off" /><Field label="Chủ tài khoản" name="bank_holder" defaultValue={p.bankHolder} autoCapitalize="characters" autoComplete="off" /><h2>Liên hệ hỗ trợ</h2><Field label="Số điện thoại" name="support_phone" type="tel" defaultValue={p.phone} /><Field label="Email" name="support_email" type="email" defaultValue={p.email} /><Submit>Lưu</Submit></Form></section>
    <section className="card stack"><h2>Dữ liệu mẫu</h2><p>Ba cơ sở, bốn sản phẩm, hộ chiếu, một tem thử và hai tài khoản để trình diễn. Mọi trang đều ghi rõ là mẫu.</p><Demo has={d.length > 0} /></section>
    <section className="card stack s"><h2>Dịch vụ kèm theo</h2><p>Email đặt lại mật khẩu: <b>{mailReady() ? 'đã bật' : 'chưa bật, bạn tạo đường dẫn ở mục Người dùng'}</b></p></section></div></main>;
}
