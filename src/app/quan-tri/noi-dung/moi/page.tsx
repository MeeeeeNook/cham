import { PostEditor } from '@/components/post-editor';
import { Bar } from '@/components/ui';
import { pageAdmin } from '@/lib/auth';
import { villageOptions } from '@/lib/shop';
export const metadata = { title: 'Viết bài' };
export default async function Page() { await pageAdmin(); return <main className="page"><Bar title="Viết bài của CHẠM" back="/quan-tri/noi-dung" /><PostEditor as="cham" villages={await villageOptions()} /></main>; }
