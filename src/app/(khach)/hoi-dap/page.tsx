import Link from 'next/link';
import { Crumbs } from '@/components/ui';
import { FaqList } from '@/components/faq-list';
import { FAQ_GROUPS } from '@/lib/faq';
import { getF, meta } from '@/lib/lang';

export const generateMetadata = meta('Hỏi đáp', 'FAQ');

export default async function Page() {
  const { t } = await getF();
  const groups = FAQ_GROUPS.map((g) => ({
    id: g.id, title: t(...g.title), entries: g.entries.map(({ id, q, a }) => ({ id, q: t(...q), a: t(...a) })),
  }));
  const labels = {
    search: t('Tìm câu trả lời', 'Find an answer'),
    placeholder: t('Ví dụ: mất mã, sang tên, tem QR', 'For example: lost code, transfer, QR tag'),
    clear: t('Xóa', 'Clear'),
    topics: t('Chọn chủ đề', 'Choose a topic'),
    all: t('Tất cả', 'All topics'),
    noResults: t('Chưa tìm thấy câu hỏi phù hợp. Hãy thử từ khác hoặc xem tất cả.', 'No matching questions. Try a different term or browse all topics.'),
    count: t('{n} câu hỏi', '{n} questions'),
    countOne: t('1 câu hỏi', '1 question'),
  };
  return <main className="wrap" style={{ paddingBottom: 48 }}>
    <Crumbs items={[[t('Trang chủ', 'Home'), '/'], [t('Hỏi đáp', 'FAQ')]]} />
    <div className="head" style={{ paddingTop: 4 }}>
      <h1>{t('Hỏi đáp', 'Questions and answers')}</h1>
      <p>{t('Từ lúc quét một chiếc tem tới lúc tặng lại món đồ, bạn có thể tìm hướng dẫn tại đây.', 'From scanning your first tag to passing on a piece, find answers here.')}</p>
    </div>
    <FaqList groups={groups} labels={labels} />
    <p style={{ marginTop: 28 }}>{t('Chưa thấy câu trả lời? ', 'Still not sure? ')}<Link className="link" href="/lien-he">{t('Nhắn cho CHẠM', 'Write to us')}</Link></p>
  </main>;
}
