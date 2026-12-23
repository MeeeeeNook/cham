import Link from 'next/link';
import { Icon } from '@/components/icon';
import { Bar } from '@/components/ui';
export const metadata = { title: 'Thêm' };
export default function Page() {
  const A = [['nguoi-dung', 'user', 'Người dùng'], ['don', 'order', 'Đơn hàng và hoa hồng'], ['nfc', 'light', 'Chip NFC'], ['lang-nghe', 'home', 'Làng nghề'], ['cai-dat', 'shield', 'Cài đặt và dữ liệu mẫu']];
  return <main className="page"><Bar title="Thêm" /><div className="list">{A.map(([h, i, t]) => <Link key={h} href={`/quan-tri/${h}`}><span style={{ color: 'var(--cham)' }}><Icon n={i} /></span><span className="grow">{t}</span><Icon n="next" s={20} /></Link>)}</div></main>;
}
