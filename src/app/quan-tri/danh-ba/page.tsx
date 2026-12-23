import Link from 'next/link';
import { Copy } from '@/components/client';
import { Icon } from '@/components/icon';
import { Bar } from '@/components/ui';
import { pageAdmin } from '@/lib/auth';
import { siteUrl } from '@/lib/passport';
export const metadata = { title: 'Danh bạ trang' };
const G: [string, string, [string, string, string][]][] = [
  ['Ai cũng mở được', 'Không cần đăng nhập.', [['/', 'Trang giới thiệu dự án', 'Gửi giám khảo, đối tác'], ['/bat-dau', 'Màn chào người mới', 'Tự hiện lần đầu mở ứng dụng'], ['/kham-pha', 'Trang chính của ứng dụng', ''], ['/tim', 'Chợ', 'Tìm và lọc sản phẩm'], ['/quet', 'Quét tem', 'Mở camera hoặc gõ mã'], ['/lang-nghe', 'Làng nghề', ''], ['/bao-cao', 'Báo món đồ đáng ngờ', ''], ['/bang-gia', 'Bảng giá cho cơ sở', ''], ['/dieu-khoan', 'Điều khoản và quyền riêng tư', '']]],
  ['Người mua', 'Cần đăng nhập.', [['/dang-nhap', 'Đăng nhập', ''], ['/dang-ky', 'Đăng ký', ''], ['/tai-khoan', 'Tài khoản của tôi', ''], ['/tu-do', 'Tủ đồ', 'Món đồ đứng tên mình'], ['/gio', 'Giỏ hàng', ''], ['/don', 'Đơn đã mua', ''], ['/yeu-thich', 'Đã lưu', ''], ['/thong-bao', 'Thông báo', ''], ['/nhan-dien', 'Nhận diện bằng ảnh', 'Cần bật AI']]],
  ['Chủ cơ sở', 'Dùng chung tài khoản với trang mua.', [['/xuong', 'Cổng cơ sở', 'Gửi đường dẫn này cho nghệ nhân'], ['/xuong/mo', 'Gửi hồ sơ mở cơ sở', '']]],
  ['Ban quản lý làng, sở ngành', 'Thêm người xem ở mục Làng nghề.', [['/lang', 'Số liệu của làng', 'Chỉ xem, không sửa']]],
  ['Quản trị', 'Chỉ quản trị viên thấy, người khác gặp trang trống.', [['/quan-tri', 'Tổng quan và việc cần xử lý', ''], ['/quan-tri/co-so', 'Duyệt cơ sở', ''], ['/quan-tri/san-pham', 'Duyệt sản phẩm, bản tiếng Anh', ''], ['/quan-tri/goi', 'Gói và tiền vào', ''], ['/quan-tri/bao-cao', 'Báo cáo hàng đáng ngờ', ''], ['/quan-tri/don', 'Đơn hàng và hoa hồng', ''], ['/quan-tri/nfc', 'Chip NFC', ''], ['/quan-tri/nguoi-dung', 'Người dùng', 'Khóa, cấp quyền, đặt lại mật khẩu'], ['/quan-tri/lang-nghe', 'Danh sách làng nghề', ''], ['/quan-tri/ket-noi', 'Kết nối dịch vụ', 'AI, email, SePay, kho ảnh'], ['/quan-tri/cai-dat', 'Cài đặt và dữ liệu mẫu', ''], ['/quan-tri/so-tay', 'Sổ tay vận hành (PDF)', '']]],
];
export default async function Page() {
  await pageAdmin();
  const base = await siteUrl(), adminBase = process.env.ADMIN_HOST ? `https://${process.env.ADMIN_HOST}` : base;
  return <main className="page"><Bar title="Danh bạ trang" back="/quan-tri/them" /><div className="stack l">{G.map(([t, d, list]) => <section key={t} className="stack"><div className="stack s"><h2>{t}</h2><p className="muted small">{d}</p></div><div className="list">{list.map(([h, a, b]) => { const c = <span className="grow"><b className="b">{a}</b><span className="small muted" style={{ display: 'block', overflowWrap: 'anywhere' }}>{h}{b ? `. ${b}` : ''}</span></span>; return <div key={h}>{h === '/' || h === '/quan-tri/so-tay' ? <a className="row grow" href={h === '/' ? base : h}>{c}</a> : <Link className="row grow" href={h}>{c}</Link>}<Copy text={(h.startsWith('/quan-tri') ? adminBase : base) + (h === '/' ? '' : h)} /></div>; })}</div></section>)}
    <section className="stack"><h2>Đường dẫn trên tem</h2><div className="card stack s"><p><b>{base}/p/MÃ</b> là trang hộ chiếu, in trong mã QR.</p><p><b>{base}/t</b> là nơi chip NFC mở ra khi chạm. Không mở tay được.</p><p className="small muted">Đã in tem rồi thì đừng đổi tên miền này. Muốn dùng tên miền riêng, hãy gắn trước khi in lô thật đầu tiên.</p></div></section>
    <Link className="btn alt" href="/quan-tri/ket-noi">Xem kết nối dịch vụ<Icon n="next" s={20} /></Link></div></main>;
}
