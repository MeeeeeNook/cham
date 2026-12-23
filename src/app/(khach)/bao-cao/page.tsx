import { report } from '@/actions/buyer';
import { Field, Form, Images, Select, Submit } from '@/components/client';
import { Bar } from '@/components/ui';
import { getUser } from '@/lib/auth';

import { one, type SP } from '@/lib/query';
import { getF, meta } from '@/lib/lang';
export const generateMetadata = meta('Báo cáo', 'Report');
export default async function Page({ searchParams }: { searchParams: SP }) {
  const { t, reasons } = await getF();
  const u = await getUser(), ma = one((await searchParams).ma).slice(0, 20);
  return <main className="page"><Bar title={t('Báo món đồ đáng ngờ', 'Report a suspicious piece')} back="/" /><Form action={report} reset><Select label={t('Chuyện gì xảy ra?', 'What happened?')} name="reason" options={reasons} empty={t('Chọn lý do', 'Choose a reason')} /><Field label={t('Mã hộ chiếu', 'Passport number')} name="code" defaultValue={ma} optional autoCapitalize="characters" /><Field label={t('Kể thêm', 'Tell us more')} name="detail" area voice hint={t('Mua ở đâu, khi nào, điểm nào không khớp.', 'Where and when you bought it, and what does not match.')} />{u && !u.guest ? <Images name="image" max={1} purpose="report-evidence" label={t('Ảnh món đồ hoặc tem', 'Photo of the piece or tag')} hint={t('Ảnh riêng tư, chỉ bạn và quản trị viên CHẠM xem được. Che thông tin cá nhân không liên quan trước khi tải.', 'This photo is private to you and CHẠM administrators. Redact unrelated personal information before uploading.')} /> : null}<Field label={t('Số điện thoại hoặc email của bạn', 'Your phone number or email')} name="contact" optional defaultValue={u?.phone ?? u?.email ?? ''} hint={t('Để CHẠM báo lại kết quả.', 'So we can tell you the outcome.')} /><Submit>{t('Gửi báo cáo', 'Send report')}</Submit></Form></main>;
}
