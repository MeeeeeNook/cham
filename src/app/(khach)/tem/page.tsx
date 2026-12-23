import Link from 'next/link';
import { Icon } from '@/components/icon';
import { Bar } from '@/components/ui';
import { one, type SP } from '@/lib/query';
export const metadata = { title: 'Kết quả chạm tem' };
const M: Record<string, [string, string, string, string]> = {
  bad: ['bad', 'cross', 'Tem này không hợp lệ', 'Chữ ký của chip không đúng. Tem không do CHẠM cấp hoặc đường dẫn đã bị sửa.'],
  replay: ['warn', 'warn', 'Lần chạm này đã được dùng', 'Mỗi lần chạm có một mã riêng. Nếu ai đó gửi cho bạn đường dẫn này, hãy tự chạm điện thoại vào tem.'],
  empty: ['info', 'light', 'Tem thật nhưng chưa gắn hộ chiếu', 'Chip do CHẠM cấp, nhưng cơ sở chưa gắn cho món đồ nào.'],
  off: ['bad', 'cross', 'Tem đã bị khóa', 'CHẠM đã khóa chip này. Đừng mua nếu người bán không giải thích được.'],
  slow: ['info', 'light', 'Bạn chạm quá nhiều lần', 'Đợi ít phút rồi chạm lại.'],
};
export default async function Page({ searchParams }: { searchParams: SP }) {
  const [k, i, t, d] = M[one((await searchParams).s)] ?? M.bad;
  return <main className="page"><Bar title="Kết quả chạm" back="/kham-pha" /><div className="stack"><div className={`verdict ${k}`} role="status"><span className="mk"><Icon n={i} /></span><div><b>{t}</b>{d}</div></div><Link className="btn" href="/quet">Quét mã QR thay thế</Link>{k !== 'info' && <Link className="btn alt" href="/bao-cao">Báo tem đáng ngờ</Link>}</div></main>;
}
