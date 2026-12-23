import { Bar } from '@/components/ui';
import { platform } from '@/lib/settings';
export const metadata = { title: 'Điều khoản và quyền riêng tư' };
const S: [string, string][] = [
  ['CHẠM lưu gì về bạn', 'Tên, số điện thoại hoặc email, địa chỉ nhận hàng, đơn hàng và các món đồ đứng tên bạn. Mật khẩu được băm, CHẠM không đọc được.'],
  ['Khi bạn quét tem', 'CHẠM ghi thời điểm, thành phố ước lượng từ địa chỉ mạng và một mã ngẫu nhiên trên trình duyệt để phát hiện tem bị sao chép. Cơ sở chỉ thấy số lượt theo ngày và theo thành phố, không thấy bạn là ai.'],
  ['Ai thấy thông tin của bạn', 'Cơ sở bán hàng thấy tên, số điện thoại và địa chỉ của đơn bạn đặt để giao hàng. Trang hộ chiếu công khai chỉ ghi món đồ đã có chủ, không ghi tên bạn.'],
  ['Tính năng AI', 'Ảnh hoặc lời kể bạn gửi được chuyển tới dịch vụ AI bên ngoài để xử lý. CHẠM không lưu ảnh nhận diện.'],
  ['Trách nhiệm của cơ sở', 'Cơ sở chịu trách nhiệm về nội dung hộ chiếu và chất lượng hàng. Cấp hộ chiếu cho hàng không do mình làm sẽ bị khóa.'],
  ['Hộ chiếu nói lên điều gì', 'Mã QR giúp tra hồ sơ nhưng có thể bị chụp lại. Tem NFC khó sao chép hơn nhiều. CHẠM không giám định món đồ.'],
  ['Xóa dữ liệu', 'Bạn tự xóa tài khoản trong mục Tôi. Đơn hàng cũ được giữ cho đối soát sau khi bỏ thông tin tài khoản; tên và địa chỉ giao hàng trên đơn vẫn còn ở phía cơ sở.'],
];
export default async function Page() {
  const p = await platform();
  return <main className="page"><Bar title="Điều khoản và quyền riêng tư" back="/tai-khoan" /><div className="stack l">{S.map(([t, d]) => <section key={t} className="stack s"><h2>{t}</h2><p>{d}</p></section>)}{(p.phone || p.email) && <section className="stack s"><h2>Liên hệ</h2><p>{[p.phone, p.email].filter(Boolean).join(', ')}</p></section>}</div></main>;
}
