import { draftKeyFor } from '@/lib/draft-key';
import { getF, metaT } from '@/lib/lang';
import { PostEditor } from '@/components/post-editor';
import { Bar } from '@/components/ui';
import { pageWorkshop } from '@/lib/auth';
import { villageOptions } from '@/lib/shop';
export const generateMetadata = metaT('Viết bài');
export default async function Page({ params }: { params: Promise<{ slug: string }> }) {
  const { T } = await getF();
  const { workshop: w, user } = await pageWorkshop((await params).slug), draftKey = draftKeyFor(user, `bai-xuong-${w.slug}-moi`);
  return <main className="page"><Bar title={T("Viết bài")} back={`/xuong/${w.slug}/bai-viet`} /><PostEditor key={draftKey ?? 'preview'} draftKey={draftKey} w={w.slug} kinds={['story', 'tutorial', 'tips', 'guide', 'travel']} villages={await villageOptions()} /></main>;
}
