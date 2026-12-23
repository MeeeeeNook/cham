import Link from 'next/link';
import { Icon, Weave } from '@/components/icon';
import { TapDemo } from '@/components/tap-demo';
import { Qr } from '@/components/ui';
import { WebFoot, WebTop } from '@/components/web';
import { getF, getLang } from '@/lib/lang';
export async function generateMetadata() {
  const en = (await getLang()) === 'en';
  return { title: { absolute: en ? 'CHẠM – Tap a craft, meet its maker' : 'CHẠM – Chạm vào món đồ, gặp người làm ra nó' }, description: en ? 'Scan the tag on a Vietnamese handmade piece to see who made it, where and how.' : 'Quét tem trên món đồ thủ công để biết ai làm, ở đâu, bằng gì và có đúng là hàng thật không.' };
}
/** Trang chủ, viết cho người đang cầm món đồ trên tay. Chuyện làm ăn nằm ở /cho-co-so, chuyện cuộc thi ở /hoi-dong. */
export default async function Home() {
  const { t } = await getF();
  const Say = ({ k, icon, h, p }: { k: string; icon: string; h: string; p: string }) => <div className="scr"><div className={`verdict ${k}`}><span className="mk"><Icon n={icon} /></span><div><b>{h}</b>{p}</div></div></div>;
  return <div className="w"><WebTop at="mua" /><main>
    <section className="b-hero"><div className="txt"><h1>{t('Món này ai làm?', 'Who made this?')}</h1><p className="lead">{t('Trên món đồ có tem CHẠM, đưa điện thoại lại gần là biết: tên người làm, làng nào, chất liệu gì, và có đúng là hàng thật không.', 'Hold your phone to a CHẠM tag and find out: the maker, the village, the materials, and whether the piece is genuine.')}</p>
      <div className="w-acts"><Link className="btn" href="/quet"><Icon n="scan" />{t('Quét tem', 'Scan a tag')}</Link></div><p className="muted" style={{ marginTop: 16 }}>{t('Miễn phí, không cần cài ứng dụng hay tạo tài khoản.', 'Free. No app to install, no account needed.')}</p></div>
      <TapDemo qr={<Qr text="https://cham-beta-steel.vercel.app/kham-pha" size={86} label="" />} /></section>

    <section className="sec w-in"><h2>{t('Ba cách hỏi một món đồ', 'Three ways to ask')}</h2><ul className="ask">
      <li><b>{t('Quét mã QR', 'Scan the QR code')}</b><p>{t('Mở camera, hướng vào mã trên tem. Hộ chiếu của đúng món đó hiện ra.', 'Point your camera at the code. The passport of that exact piece opens.')}</p></li>
      <li><b>{t('Chạm tem NFC', 'Tap the NFC tag')}</b><p>{t('Áp lưng điện thoại vào tem, như khi quẹt thẻ. Mỗi lần chạm có một mã mới nên tem không chép lại được.', 'Touch the back of your phone to the tag, as you would a card reader. Every tap makes a new code, so the tag cannot be copied.')}</p></li>
      <li><b>{t('Chụp ảnh khi không có tem', 'No tag? Take a photo')}</b><p>{t('AI đoán món đồ thuộc nghề nào và gợi ý câu nên hỏi người bán. Cách này không nói được thật hay giả.', 'The AI guesses the craft and suggests what to ask the seller. It cannot tell you whether a piece is genuine.')}</p></li></ul></section>

    <section className="dark"><Weave id="w1" /><div className="sec w-in"><h2>{t('Chắc đến đâu, CHẠM nói đến đó', 'We only say what we know')}</h2><p className="lead">{t('Bạn sẽ gặp một trong ba câu trả lời này.', 'You will see one of three answers.')}</p><div className="say">
      <div><Say k="ok" icon="check" h={t('Tem NFC thật, vừa chạm xong', 'Genuine NFC tag, just tapped')} p={t('Chip trên món đồ đã ký đúng cho lần chạm này.', 'The chip signed this tap correctly.')} /><h3>{t('Yên tâm', 'You can relax')}</h3><p>{t('Con chip trước mặt bạn là chip CHẠM cấp cho xưởng.', 'The chip in front of you is the one we gave the workshop.')}</p></div>
      <div><Say k="info" icon="pass" h={t('Có trong sổ hộ chiếu của CHẠM', 'Found in the CHẠM register')} p={t('Mã QR có thể bị chụp lại.', 'A QR code can be photographed.')} /><h3>{t('Nhìn kỹ thêm chút', 'Look a little closer')}</h3><p>{t('So ảnh, số thứ tự và mô tả với món đồ trên tay.', 'Compare the photo, number and description with the piece in your hand.')}</p></div>
      <div><Say k="bad" icon="cross" h={t('Tem này không hợp lệ', 'This tag is not valid')} p={t('Tem không do CHẠM cấp.', 'CHẠM did not issue this tag.')} /><h3>{t('Khoan mua', 'Hold off')}</h3><p>{t('Bấm báo cáo để chúng tôi hỏi lại xưởng. Bạn không cần đăng nhập.', 'Send a report and we will check with the workshop. No sign-in needed.')}</p></div></div></div></section>

    <section className="own"><div className="pic" role="img" aria-label={t('Khăn lụa đỏ dệt hoa cúc', 'Red silk scarf with chrysanthemum weave')} /><div className="txt"><h2>{t('Mua rồi, món đồ đứng tên bạn', 'Once it is yours, it says so')}</h2><ul>
      <li><h3>{t('Giữ trong tủ đồ', 'Keep it in your collection')}</h3><p>{t('Nhập mã trong hộp là hộ chiếu ghi bạn là chủ.', 'Enter the code from the box and the passport names you as the owner.')}</p></li>
      <li><h3>{t('Tặng kèm câu chuyện', 'Give it with its story')}</h3><p>{t('Gửi một đường dẫn, người nhận thành chủ mới và biết ai đã làm món quà.', 'Send a link. The new owner learns who made their gift.')}</p></li>
      <li><h3>{t('Biết cách giữ gìn', 'Know how to care for it')}</h3><p>{t('Hộ chiếu có lời dặn bảo quản, sửa chữa của chính người làm.', 'The passport carries care and repair advice from the maker.')}</p></li></ul>
      <div className="w-acts"><Link className="btn alt" href="/dang-ky">{t('Tạo tài khoản miễn phí', 'Create a free account')}</Link></div></div></section>

    <section className="sec w-in last"><h2>{t('Có món nào quanh bạn mang tem CHẠM không?', 'Is there a CHẠM tag near you?')}</h2><div className="w-acts"><Link className="btn" href="/quet"><Icon n="scan" />{t('Quét thử', 'Scan it')}</Link></div><p className="muted" style={{ marginTop: 28 }}>{t('Bạn làm nghề thủ công? ', 'Do you make crafts? ')}<Link className="link" href="/cho-co-so">{t('Xem trang cho chủ cơ sở', 'See the workshop page')}</Link></p></section>
  </main><WebFoot /></div>;
}
