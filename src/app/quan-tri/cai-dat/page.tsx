import { saveSettings } from '@/actions/admin';
import { Field, Form, Select, Submit } from '@/components/client';
import { Demo } from '@/components/demo';
import { Bar } from '@/components/ui';
import { previewDemoCleanup } from '@/lib/demo-cleanup';
import { pageAdmin } from '@/lib/auth';
import { platform } from '@/lib/settings';
import { BANKS } from '@/lib/vietqr';
export const metadata = { title: 'Cài đặt' };
export default async function Page() {
  await pageAdmin();
  const [p, d] = await Promise.all([platform(), previewDemoCleanup().catch(()=>null)]);
  return <main className="page"><Bar title="Cài đặt" back="/quan-tri/them" /><div className="stack l"><section className="card"><Form action={saveSettings}><h2>Tài khoản thu tiền gói</h2><p className="muted">Hiện trong mã VietQR khi xưởng đăng ký gói.</p><Select label="Ngân hàng" name="bank_bin" options={BANKS} empty="Chưa đặt" defaultValue={p.bankBin} /><Field label="Số tài khoản" name="bank_account" defaultValue={p.bankAccount} inputMode="numeric" autoComplete="off" /><Field label="Chủ tài khoản" name="bank_holder" defaultValue={p.bankHolder} autoCapitalize="characters" autoComplete="off" /><h2>Liên hệ hỗ trợ</h2><Field label="Số điện thoại" name="support_phone" type="tel" defaultValue={p.phone} /><Field label="Email" name="support_email" type="email" defaultValue={p.email} /><Submit>Lưu</Submit></Form></section>
    <section className="card stack"><h2>Dữ liệu minh họa</h2><p>Xem đúng số bản ghi minh họa hiện có trước khi xóa. Bài hướng dẫn biên tập và dữ liệu thật được giữ lại; nếu có tương tác thật hoặc chưa rõ nguồn gốc, hệ thống sẽ dừng và không xóa gì.</p>{d?<Demo preview={d}/>:<p className="msg warn">Chưa đọc được dữ liệu minh họa. Không thể tạo hoặc xóa lúc này. Tải lại trang để thử lại.</p>}</section></div></main>;
}
