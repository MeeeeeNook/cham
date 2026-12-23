import Link from 'next/link';
import { Identify } from '@/components/ai';
import { Crumbs, Photo } from '@/components/ui';
import { getUser } from '@/lib/auth';
import { getF, meta } from '@/lib/lang';
import { byCraft } from '@/lib/shop';
export const generateMetadata = meta('Nhận diện bằng ảnh', 'Identify by photo');
export default async function Page() {
  const [{ t, craftName }, ks, user] = await Promise.all([getF(), byCraft(), getUser()]);
  const tips: [string, string][] = [
    [t('Một món, nền trơn', 'One piece, plain background'), t('Đặt lên bàn hoặc trước tường. Nhiều món chung một ảnh thì AI hay nhầm.', 'Put it on a table or against a wall. Several pieces in one photo confuse the AI.')],
    [t('Ánh sáng ban ngày', 'Daylight'), t('Đứng cạnh cửa sổ, tắt đèn flash. Men và sơn bóng dễ bị lóa.', 'Stand by a window with the flash off. Glaze and lacquer glare easily.')],
    [t('Thêm một ảnh chi tiết', 'Try a close-up too'), t('Chưa rõ thì chụp lại nét vẽ, mối đan, vết búa hoặc đáy món đồ.', 'If the answer is vague, photograph a brush stroke, a weave, a hammer mark or the base.')],
  ];
  return <main className="wrap" style={{ paddingBottom: 48 }}><Crumbs items={[[t('Quét tem', 'Scan'), '/quet'], [t('Nhận diện bằng ảnh', 'Identify by photo')]]} /><div className="head" style={{ padding: '4px 0 18px' }}><h1>{t('Đây là đồ gì?', 'What is this piece?')}</h1><p>{t('Chụp một món đồ thủ công. AI đoán nghề, nói vì sao đoán vậy và dẫn bạn tới trang của món giống nhất.', 'Photograph a handmade piece. The AI guesses the craft, explains why, and takes you to the closest match.')}</p></div>
    <div className="pdw"><Identify canTeach={Boolean(user && !user.guest)} isPreview={Boolean(user?.guest)} /><aside className="pda" style={{ paddingTop: 0 }}><div className="vc"><h2>{t('Chụp thế nào cho dễ nhận', 'For a better guess')}</h2>{tips.map(([a, b]) => <div key={a}><b>{a}</b><p className="note">{b}</p></div>)}</div></aside></div>
    {ks.length > 0 && <section className="sec" style={{ paddingBottom: 0 }}><h2 style={{ marginBottom: 14 }}>{t('Đang có trên CHẠM để so', 'On CHẠM to compare with')}</h2><div className={`pgrid ${ks.length === 5 ? 'five' : ''}`}>{ks.slice(0, 10).map((k) => <Link key={k.k} className="pc" href={`/san-pham?nghe=${k.k}`}><span className="im"><Photo id={k.img} craft={k.k} alt="" /></span><h3>{craftName(k.k)}</h3><span className="m">{t(`${k.n} món`, `${k.n} pieces`)}</span></Link>)}</div></section>}</main>;
}
