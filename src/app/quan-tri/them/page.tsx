import Link from 'next/link';
import { count, eq } from 'drizzle-orm';
import { AppDoor } from '@/components/chip-button';
import { Icon } from '@/components/icon';
import { Bar } from '@/components/ui';
import { db, reports } from '@/db';
import { pageAdmin } from '@/lib/auth';
export const metadata = { title: 'Thêm' };
export default async function Page() {
  await pageAdmin();
  const [{ n }] = await db.select({ n: count() }).from(reports).where(eq(reports.status, 'open'));
  const G: [string, string, string, number?][][] = [
    [['noi-dung', 'order', 'Bài viết'], ['binh-luan', 'chat', 'Bình luận'], ['bao-cao', 'warn', 'Báo cáo hàng đáng ngờ', n], ['nguoi-dung', 'user', 'Người dùng'], ['nfc', 'light', 'Chip NFC'], ['lang-nghe', 'home', 'Làng nghề']],
    [['nhat-ky', 'clock', 'Nhật ký'], ['danh-ba', 'grid', 'Danh bạ trang'], ['ket-noi', 'share', 'Kết nối dịch vụ'], ['cai-dat', 'shield', 'Cài đặt và dữ liệu minh họa']]];
  return <main className="page"><Bar title="Thêm" /><div className="stack l"><div className="list"><a href="/giai-thich-cham.pdf"><span style={{ color: 'var(--cham)' }}><Icon n="order" /></span><span className="grow b">Giải thích toàn bộ web (PDF)</span><Icon n="next" s={20} /></a></div>{G.map((g, i) => <div key={i} className="list">{g.map(([h, ic, t, b]) => <Link key={h} href={`/quan-tri/${h}`}><span style={{ color: 'var(--cham)' }}><Icon n={ic} /></span><span className="grow">{t}</span>{!!b && <span className="tag bad">{b}</span>}<Icon n="next" s={20} /></Link>)}</div>)}<AppDoor /></div></main>;
}
