import { report } from '@/actions/buyer';
import { Field, Form, Submit } from '@/components/client';
import { Crumbs } from '@/components/ui';
import { getUser } from '@/lib/auth';
import { getF, meta } from '@/lib/lang';
export const generateMetadata = meta('Liên hệ', 'Contact');
export default async function Page() {
  const { t } = await getF(), u = await getUser();
  return <main className="wrap" style={{ paddingBottom: 48 }}><Crumbs items={[[t('Trang chủ', 'Home'), '/'], [t('Liên hệ', 'Contact')]]} /><div style={{ maxWidth: 620 }} className="stack l"><div className="head" style={{ padding: '4px 0 0' }}><h1>{t('Nhắn cho CHẠM', 'Write to us')}</h1><p>{t('Góp ý, hợp tác, báo chí hay cần giúp dùng trang, bạn viết ở đây. Hỏi về một món đồ thì nhắn thẳng xưởng ở trang của món đó sẽ nhanh hơn.', 'Feedback, partnerships, press or help with the site: write here. For questions about a piece, it is quicker to ask the workshop on its page.')}</p></div>
    <Form action={report} hidden={{ reason: 'other' }} reset><Field label={t('Nội dung', 'Message')} name="detail" area rows={6} maxLength={1500} /><Field label={t('Số điện thoại hoặc email để CHẠM trả lời', 'Phone or email so we can reply')} name="contact" defaultValue={u?.guest ? '' : u?.phone ?? u?.email ?? ''} /><Submit className="btn">{t('Gửi', 'Send')}</Submit></Form></div></main>;
}
