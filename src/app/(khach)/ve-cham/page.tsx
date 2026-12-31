import Link from 'next/link';
import '../../gioi.css';
import { Anatomy, Before, Head, Hero, journey, NextFeasts, owning, Shots, TagAndPhone, Team, Villages, WhoGains } from '@/components/gioi';
import { Icon } from '@/components/icon';
import { hasDemo } from '@/components/site';
import { TryPortal } from '@/components/try-portal';
import { Walk } from '@/components/walk';
import { getF, metaD } from '@/lib/lang';
export const generateMetadata = metaD(['Giới thiệu', 'About'], ['CHẠM cấp cho mỗi món đồ thủ công một hộ chiếu số: ai làm, làng nào, làm thế nào và đang đứng tên ai.', 'CHẠM gives every handmade piece a digital passport: who made it, in which village, how, and whose it is now.']);
/** Trang giới thiệu cho mọi người. Bản đầy đủ có kế hoạch và số liệu nằm ở /hoi-dong. */
export default async function Page() {
  const { t } = await getF(), demo = await hasDemo();
  const rule: [string, string, string][] = [
    ['chat', t('Chuyện nghề đi trước', 'The craft comes first'), t('Biết hàng thật chỉ mất một giây. Điều ở lại lâu hơn là biết hoa sen kia ai vẽ, và vì sao lại là hoa sen.', 'Knowing a piece is genuine takes one second. What stays longer is knowing who painted the lotus, and why it is a lotus.')],
    ['user', t('Xưởng tự kể bằng lời của mình', 'Workshops tell it in their own words'), t('CHẠM kiểm tra trước khi đăng, không viết hộ. Tên người làm luôn đứng cạnh tên món đồ.', 'We check before publishing, but do not write for them. The maker’s name always stands beside the piece.')],
    ['shield', t('Nói đúng mức con tem làm được', 'We say what a tag can and cannot do'), t('Con tem chứng minh hộ chiếu là thật. Còn món đồ trên tay, bạn vẫn nên so ảnh, số đo và dấu tay nghề.', 'A tag proves the passport is genuine. For the piece in your hand, still compare the photos, measurements and maker’s marks.')],
    ['order', t('Không đứng giữa việc mua bán', 'We stay out of the sale'), t('Bán ở chợ, cửa hàng hay trên mạng đều được. CHẠM không giữ tiền hàng, không lấy phần trăm.', 'Sell at the market, in a shop or online. We never hold the money or take a percentage.')],
  ];
  return <main>
    <Hero h={t('Để người làm ra món đồ được nhớ tên', 'So the maker is remembered')} p={t('Người mua cầm một chiếc bình đẹp mà không biết ai vẽ, vẽ ở đâu, mất bao nhiêu ngày. CHẠM gắn cho mỗi món một hộ chiếu để những điều đó đi theo nó.', 'A buyer holds a fine vase without knowing who painted it, where, or how many days it took. CHẠM gives each piece a passport so that story travels with it.')} acts={<><Link className="btn wh" href="/tem-mau"><Icon n="scan" s={20} />{t('Thử quét một tem', 'Try a tag')}</Link><Link className="btn alt" href="/hoi-dong">{t('Hồ sơ dự án đầy đủ', 'Full project brief')}</Link></>}><TagAndPhone /></Hero>
    <section className="g-s"><div className="wrap"><Head h={t('Cùng một bức tranh, hai cách rời xưởng', 'One print, two ways to leave the workshop')}>{t('Tranh vẫn vậy. Khác ở chỗ người cầm nó biết được bao nhiêu.', 'The print is the same. What changes is how much its owner gets to know.')}</Head><Before /></div></section>
    <section className="g-s alt"><div className="wrap"><Head h={t('CHẠM làm việc đó thế nào', 'How we do it')}>{t('Đi theo một bức Đám cưới chuột từ xưởng ở Đông Hồ tới người được tặng.', 'Follow one Rats’ Wedding print from a Đông Hồ workshop to the person who receives it as a gift.')}</Head><Walk items={journey(t)} label={t('Sáu bước của một món đồ', 'Six steps of a piece')} /></div></section>
    <section className="g-s"><div className="wrap"><Head h={t('Trang của mỗi món dành phần lớn chỗ để kể chuyện', 'Most of each page is given to the story')} /><Anatomy /></div></section>
    <section className="g-s dk"><div className="wrap"><Head h={t('Món đồ có nhiều đời chủ', 'A piece has many owners')}>{t('Đồ thủ công sống lâu hơn người mua đầu tiên. Khi tặng, để lại hay bán đi, tên chủ được chuyển theo và hành trình ghi thêm một dòng. Người giữ sau vẫn biết ai đã làm ra nó.', 'Handmade things outlive their first buyer. When a piece is given, inherited or sold, the name moves with it and the history gains a line. Whoever holds it next still knows who made it.')}</Head><Shots items={owning(t)} /></div></section>
    <section className="g-s"><div className="wrap"><Villages /><h3 style={{ fontSize: 21, margin: '40px 0 16px' }}>{t('Ba dịp sắp tới ở các làng', 'Three dates coming up')}</h3><NextFeasts /></div></section>
    <section className="g-s alt"><div className="wrap"><Head h={t('CHẠM làm cho ai', 'Who it is for')} /><WhoGains /></div></section>
    <section className="g-s"><div className="wrap g-two"><div><Head h={t('Bốn điều CHẠM giữ', 'Four things we hold to')} /><ul className="g-ck">{rule.map(([i, h, p]) => <li key={h}><Icon n={i} s={21} /><b>{h}</b><p>{p}</p></li>)}</ul></div><div><Head h={t('Những người làm CHẠM', 'The people behind CHẠM')} /><Team /></div></div></section>
    <section className="g-s" style={{ paddingTop: 0 }}><div className="wrap"><div className="band"><div className="im" style={{ backgroundImage: 'url(/that/vai-sap.jpg)' }} /><div className="tx"><h2>{t('Cầm điện thoại lên thử', 'Pick up your phone')}</h2><p>{t('Quét một con tem, hoặc vào xem khu quản lý của một xưởng mẫu.', 'Scan a tag, or step into a sample workshop’s portal.')}</p><div className="acts"><Link className="btn" href="/tem-mau">{t('Mở trang tem', 'Open the tags')}</Link>{demo && <TryPortal className="btn ghost" />}<Link className="btn ghost" href="/lien-he">{t('Liên hệ', 'Contact')}</Link></div></div></div></div></section>
  </main>;
}
