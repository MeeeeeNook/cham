import { Bar } from '@/components/ui';
import { getF, meta } from '@/lib/lang';
import { platform } from '@/lib/settings';
export const generateMetadata = meta('Điều khoản và quyền riêng tư', 'Terms and privacy');
const S: [[string, string], [string, string]][] = [
  [['CHẠM lưu gì về bạn', 'Tên, số điện thoại hoặc email, địa chỉ nhận hàng, đơn hàng và các món đồ đứng tên bạn. Mật khẩu được băm, CHẠM không đọc được.'], ['What we keep about you', 'Your name, phone or email, delivery address, orders and the pieces in your name. Passwords are hashed; we cannot read them.']],
  [['Khi bạn quét tem', 'CHẠM ghi thời điểm, thành phố ước lượng từ địa chỉ mạng và một mã ngẫu nhiên trên trình duyệt để phát hiện tem bị sao chép. Cơ sở chỉ thấy số lượt theo ngày và theo thành phố, không thấy bạn là ai.'], ['When you scan a tag', 'We record the time, a city estimated from your network address and a random code in your browser, to spot copied tags. Workshops only see counts by day and by city, never who you are.']],
  [['Ai thấy thông tin của bạn', 'Cơ sở bán hàng thấy tên, số điện thoại và địa chỉ của đơn bạn đặt để giao hàng. Trang hộ chiếu công khai chỉ ghi món đồ đã có chủ, không ghi tên bạn.'], ['Who sees your details', 'A workshop sees the name, phone and address on orders you place with it, so it can deliver. The public passport only says a piece has an owner, not who.']],
  [['Tính năng AI', 'Ảnh hoặc lời kể bạn gửi được chuyển tới dịch vụ AI bên ngoài để xử lý. CHẠM không lưu ảnh nhận diện.'], ['AI features', 'Photos or notes you send are passed to an outside AI service. CHẠM does not keep identification photos.']],
  [['Trách nhiệm của cơ sở', 'Cơ sở chịu trách nhiệm về nội dung hộ chiếu và chất lượng hàng. Cấp hộ chiếu cho hàng không do mình làm sẽ bị khóa.'], ['What workshops are responsible for', 'Workshops answer for what their passports say and for the quality of their goods. Issuing passports for goods they did not make leads to a ban.']],
  [['Hộ chiếu nói lên điều gì', 'Mã QR giúp tra hồ sơ nhưng có thể bị chụp lại. Tem NFC khó sao chép hơn nhiều. CHẠM không giám định món đồ.'], ['What a passport proves', 'A QR code opens the record but can be photographed. An NFC tag is far harder to copy. CHẠM does not appraise pieces.']],
  [['Xóa dữ liệu', 'Bạn tự xóa tài khoản trong mục Tôi. Đơn hàng cũ được giữ cho đối soát sau khi bỏ thông tin tài khoản; tên và địa chỉ giao hàng trên đơn vẫn còn ở phía cơ sở.'], ['Deleting your data', 'You can delete your account under Me. Old orders are kept for bookkeeping without your account details; the delivery name and address stay with the workshop.']],
];
export default async function Page() {
  const p = await platform(), { t, en } = await getF();
  return <main className="page"><Bar title={t('Điều khoản và quyền riêng tư', 'Terms and privacy')} back="/tai-khoan" /><div className="stack l">{S.map((x) => { const [h, d] = x[en ? 1 : 0]; return <section key={h} className="stack s"><h2>{h}</h2><p>{d}</p></section>; })}{(p.phone || p.email) && <section className="stack s"><h2>{t('Liên hệ', 'Contact')}</h2><p>{[p.phone, p.email].filter(Boolean).join(', ')}</p></section>}</div></main>;
}
