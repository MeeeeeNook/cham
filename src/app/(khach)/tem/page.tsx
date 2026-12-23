import Link from 'next/link';
import { Icon } from '@/components/icon';
import { Bar } from '@/components/ui';
import { one, type SP } from '@/lib/query';
import { getF, meta } from '@/lib/lang';
export const generateMetadata = meta('Kết quả chạm tem', 'Tap result');
export default async function Page({ searchParams }: { searchParams: SP }) {
  const { t } = await getF();
  const M: Record<string, [string, string, string, string]> = {
  bad: ['bad', 'cross', t('Tem này không hợp lệ', 'This tag is not valid'), t('Chữ ký của chip không đúng. Tem không do CHẠM cấp hoặc đường dẫn đã bị sửa.', 'The chip signature is wrong. This tag was not issued by CHẠM, or the link was changed.')],
  replay: ['warn', 'warn', t('Lần chạm này đã được dùng', 'This tap was already used'), t('Mỗi lần chạm có một mã riêng. Nếu ai đó gửi cho bạn đường dẫn này, hãy tự chạm điện thoại vào tem.', 'Every tap has its own code. If someone sent you this link, tap the tag with your own phone.')],
  empty: ['info', 'light', t('Tem thật nhưng chưa gắn hộ chiếu', 'Genuine tag, no passport yet'), t('Chip do CHẠM cấp, nhưng cơ sở chưa gắn cho món đồ nào.', 'CHẠM issued this chip, but the workshop has not attached it to a piece.')],
  off: ['bad', 'cross', t('Tem đã bị khóa', 'This tag is blocked'), t('CHẠM đã khóa chip này. Đừng mua nếu người bán không giải thích được.', 'CHẠM blocked this chip. Do not buy unless the seller can explain why.')],
  slow: ['info', 'light', t('Bạn chạm quá nhiều lần', 'Too many taps'), t('Đợi ít phút rồi chạm lại.', 'Wait a few minutes and tap again.')],
  };
  const [k, i, head, d] = M[one((await searchParams).s)] ?? M.bad;
  return <main className="page"><Bar title={t('Kết quả chạm', 'Tap result')} back="/kham-pha" /><div className="stack"><div className={`verdict ${k}`} role="status"><span className="mk"><Icon n={i} /></span><div><b>{head}</b>{d}</div></div><Link className="btn" href="/quet">{t('Quét mã QR thay thế', 'Scan the QR code instead')}</Link>{k !== 'info' && <Link className="btn alt" href="/bao-cao">{t('Báo tem đáng ngờ', 'Report this tag')}</Link>}</div></main>;
}
