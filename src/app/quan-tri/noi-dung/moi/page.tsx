import { draftKeyFor } from '@/lib/draft-key';
import { PostEditor } from '@/components/post-editor';
import { Bar } from '@/components/ui';
import { pageAdmin } from '@/lib/auth';
import { villageOptions } from '@/lib/shop';
export const metadata = { title: 'Viết bài' };
export default async function Page() { const user = await pageAdmin(), draftKey = draftKeyFor(user, 'bai-cham-moi'); return <main className="page"><Bar title="Viết bài của CHẠM" back="/quan-tri/noi-dung" /><PostEditor key={draftKey ?? 'preview'} draftKey={draftKey} as="cham" villages={await villageOptions()} /></main>; }
