import { saveBank, saveWorkshop } from '@/actions/workshop';
import { Field, Form, Select, Submit } from '@/components/client';
import { Bar } from '@/components/ui';
import { WorkshopFields } from '@/components/workshop-form';
import { db, villages } from '@/db';
import { pageWorkshop } from '@/lib/auth';
import { BANKS } from '@/lib/vietqr';
export const metadata = { title: 'Hồ sơ cơ sở' };
export default async function Page({ params }: { params: Promise<{ slug: string }> }) {
  const { workshop: w, isOwner } = await pageWorkshop((await params).slug);
  return <main className="page"><Bar title="Hồ sơ cơ sở" back={`/xuong/${w.slug}/them`} />{!isOwner ? <p className="msg info">Chỉ chủ cơ sở sửa được hồ sơ và tài khoản nhận tiền.</p> : <div className="stack l">
    {w.status === 'rejected' && <p className="msg err"><b>CHẠM cần bạn sửa</b>{w.reviewNote}</p>}
    <Form action={saveWorkshop} hidden={{ w: w.slug }}><WorkshopFields w={w} villages={await db.query.villages.findMany({ orderBy: villages.name })} /><Submit>{w.status === 'rejected' ? 'Lưu và gửi lại' : 'Lưu hồ sơ'}</Submit></Form>
    <section className="card"><Form action={saveBank} hidden={{ w: w.slug }}><h2>Tài khoản nhận tiền</h2><p className="muted">Khách chuyển khoản thẳng vào đây qua mã VietQR. CHẠM không giữ tiền.</p><Select label="Ngân hàng" name="bank" options={BANKS} empty="Không nhận chuyển khoản" defaultValue={w.bankBin ?? ''} /><Field label="Số tài khoản" name="account" inputMode="numeric" defaultValue={w.bankAccount ?? ''} autoComplete="off" /><Field label="Tên chủ tài khoản" name="holder" defaultValue={w.bankHolder ?? ''} autoCapitalize="characters" autoComplete="off" /><Submit>Lưu tài khoản</Submit></Form></section></div>}</main>;
}
