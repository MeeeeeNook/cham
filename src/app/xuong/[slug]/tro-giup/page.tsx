import Link from 'next/link';
import { askHelp } from '@/actions/workshop';
import { Field, Form, Select, Submit } from '@/components/client';
import { Icon } from '@/components/icon';
import { Bar } from '@/components/ui';
import { pageWorkshop } from '@/lib/auth';
import { getF, metaT } from '@/lib/lang';
import { platform } from '@/lib/settings';
export const generateMetadata = metaT('Cần giúp');
export default async function Page({ params }: { params: Promise<{ slug: string }> }) {
  const { t, T } = await getF(), { workshop: w } = await pageWorkshop((await params).slug), p = await platform();
  return <main className="page"><Bar title={T('Cần giúp')} back={`/xuong/${w.slug}/them`} /><div className="stack l"><div className="list"><Link href="/huong-dan/xuong"><span style={{ color: 'var(--cham)' }}><Icon n="order" /></span><span className="grow"><b className="b">{t('Sổ tay cho chủ xưởng', 'Workshop handbook')}</b><span className="small muted" style={{ display: 'block' }}>{t('Từng bước có hình, in ra giấy được', 'Every step with pictures, ready to print')}</span></span><Icon n="next" s={20} /></Link>
    {p.phone && <a href={`tel:${p.phone}`}><span style={{ color: 'var(--cham)' }}><Icon n="phone" /></span><span className="grow"><b className="b num">{p.phone}</b><span className="small muted" style={{ display: 'block' }}>{t('Gọi hoặc nhắn Zalo cho CHẠM', 'Call or message CHẠM on Zalo')}</span></span></a>}{p.email && <a href={`mailto:${p.email}`}><span style={{ color: 'var(--cham)' }}><Icon n="mail" /></span><span className="grow b">{p.email}</span></a>}</div>
    <section className="card"><Form action={askHelp} hidden={{ w: w.slug }} reset><h2>{t('Nhờ CHẠM làm giúp', 'Ask CHẠM to help')}</h2><Select label={t('Bạn cần gì?', 'What do you need?')} name="topic" options={{ tem: t('Đặt tem in sẵn, bóc là vỡ', 'Order printed, tamper-evident tags'), nfc: t('Đặt chip NFC', 'Order NFC chips'), nhap: t('Nhờ chụp ảnh, nhập sản phẩm', 'Help with photos and listings'), khac: t('Việc khác', 'Something else') }} defaultValue="tem" /><Field label={t('Nói rõ hơn', 'Tell us more')} name="detail" area rows={4} maxLength={1200} placeholder={t('Ví dụ: cần 200 tem, giao trước ngày 20', 'For example: 200 tags, delivered before the 20th')} /><p className="small muted">{t(`CHẠM gọi lại số ${w.phone}. Tem in sẵn từ 1.500 đ một tem, chip NFC từ 8.000 đ.`, `We will call you on ${w.phone}. Printed tags start at VND 1,500 each and NFC chips at VND 8,000.`)}</p><Submit className="btn">{t('Gửi', 'Send')}</Submit></Form></section></div></main>;
}
