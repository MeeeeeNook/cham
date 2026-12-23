import { draftKeyFor } from '@/lib/draft-key';
import { PostEditor } from '@/components/post-editor';
import { Crumbs } from '@/components/ui';
import { pageUser } from '@/lib/auth';
import { getF, meta } from '@/lib/lang';
import { villageOptions } from '@/lib/shop';
export const generateMetadata = meta('Viết bài', 'Write a post');
export default async function Page() {
  const { t } = await getF(); const user = await pageUser('/viet/moi'), draftKey = draftKeyFor(user, 'bai-cong-dong-moi');
  return <main className="wrap" style={{ maxWidth: 940, paddingBottom: 48 }}><Crumbs items={[[t('Bài viết của tôi', 'My posts'), '/viet'], [t('Viết bài', 'Write a post')]]} /><div className="head" style={{ paddingTop: 4 }}><h1>{t('Viết bài', 'Write a post')}</h1><p>{t('Viết những gì bạn biết hoặc đã thấy tận mắt. Đừng chép bài của người khác, và hỏi người trong ảnh trước khi đăng.', 'Write what you know or have seen for yourself. Please do not copy other people’s work, and ask anyone in your photos first.')}</p></div><PostEditor key={draftKey ?? 'preview'} draftKey={draftKey} villages={await villageOptions()} /></main>;
}
