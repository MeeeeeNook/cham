import Link from 'next/link';
import { count, eq } from 'drizzle-orm';
import { Icon } from '@/components/icon';
import { Bar } from '@/components/ui';
import { db, reports } from '@/db';
import { pageAdmin } from '@/lib/auth';
export const metadata = { title: 'Thêm' };
export default async function Page() {
  await pageAdmin();
  const [{ n }] = await db.select({ n: count() }).from(reports).where(eq(reports.status, 'open'));
  const G: [string, string, string, number?][][] = [
    [['bao-cao', 'warn', 'Báo cáo hàng đáng ngờ', n], ['don', 'order', 'Đơn hàng và hoa hồng'], ['nguoi-dung', 'user', 'Người dùng'], ['nfc', 'light', 'Chip NFC'], ['lang-nghe', 'home', 'Làng nghề']],
    [['danh-ba', 'grid', 'Danh bạ trang'], ['ket-noi', 'share', 'Kết nối dịch vụ'], ['cai-dat', 'shield', 'Cài đặt và dữ liệu mẫu']]];
  return <main className="page"><Bar title="Thêm" /><div className="stack l"><div className="list"><a href="/quan-tri/so-tay"><span style={{ color: 'var(--cham)' }}><Icon n="order" /></span><span className="grow b">Sổ tay vận hành (PDF)</span><Icon n="next" s={20} /></a></div>{G.map((g, i) => <div key={i} className="list">{g.map(([h, ic, t, b]) => <Link key={h} href={`/quan-tri/${h}`}><span style={{ color: 'var(--cham)' }}><Icon n={ic} /></span><span className="grow">{t}</span>{!!b && <span className="tag bad">{b}</span>}<Icon n="next" s={20} /></Link>)}</div>)}</div></main>;
}
