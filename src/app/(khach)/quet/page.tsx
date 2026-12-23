import Link from 'next/link';
import { Icon } from '@/components/icon';
import { Scanner } from '@/components/scanner';
import { getF, meta } from '@/lib/lang';
import { siteUrl } from '@/lib/passport';
export const generateMetadata = meta('Quét tem', 'Scan');
export default async function Page() {
  const [{ t }, canonicalOrigin] = await Promise.all([getF(), siteUrl()]);
  return <main className="wrap" style={{ paddingBottom: 48 }}><div className="head"><h1>{t('Quét tem', 'Scan a tag')}</h1></div><Scanner canonicalOrigin={canonicalOrigin} />
    <section className="sec"><div className="ways two2"><div><span className="i"><Icon n="camera" s={21} /></span><h3>{t('Món đồ không có tem?', 'No tag on the piece?')}</h3><p>{t('Chụp ảnh món đồ. AI đoán đó là đồ gì, thuộc nghề nào, rồi dẫn bạn tới món giống nhất trên CHẠM.', 'Photograph it. The AI guesses what it is and which craft it belongs to, then shows the closest match on CHẠM.')}</p><Link className="btn" href="/nhan-dien">{t('Nhận diện bằng ảnh', 'Identify by photo')}</Link></div>
      <div><span className="i"><Icon n="scan" s={21} /></span><h3>{t('Chưa có tem trong tay?', 'No tag at hand?')}</h3><p>{t('Lấy vài mã đang chạy để quét thử, thử luôn cả tem NFC và bước nhận quyền sở hữu.', 'Use one of our live codes. You can try an NFC tap and the ownership step too.')}</p><Link className="btn alt" href="/tem-mau">{t('Tem để quét thử', 'Tags to try')}</Link></div></div></section></main>;
}
