import { draftKeyFor } from '@/lib/draft-key';
import Link from 'next/link';
import { notFound } from 'next/navigation';
import { and, eq } from 'drizzle-orm';
import { deletePost } from '@/actions/community';
import { ActButton, Sheet } from '@/components/client';
import { PostEditor } from '@/components/post-editor';
import { Bar, statusKind } from '@/components/ui';
import { db, posts } from '@/db';
import { pageWorkshop } from '@/lib/auth';
import { getF, metaT } from '@/lib/lang';
import { POST_STATUS } from '@/lib/posts';
import { one, type SP } from '@/lib/query';
import { villageOptions } from '@/lib/shop';
import { isId } from '@/lib/util';
export const generateMetadata = metaT('Sửa bài');
export default async function Page({ params, searchParams }: { params: Promise<{ slug: string; id: string }>; searchParams: SP }) {
  const { T } = await getF();
  const f = await getF(), { slug, id } = await params, { workshop: w, user } = await pageWorkshop(slug), [p] = isId(id) ? await db.select().from(posts).where(and(eq(posts.id, id), eq(posts.workshopId, w.id))) : [];
  if (!p) notFound();
  return <main className="page"><Bar title={T("Sửa bài")} back={`/xuong/${slug}/bai-viet`}><span className={`tag ${statusKind(p.status === 'published' ? 'approved' : p.status)}`}>{f.t(...POST_STATUS[p.status])}</span>{p.status === 'published' && <Link className="btn alt sm" href={`/bai/${p.slug}`}>{T("Xem bài")}</Link>}</Bar><div className="stack">
    {one((await searchParams).luu) && <p className="msg ok" role="status">{p.status === 'pending' ? T("Đã gửi. CHẠM đọc xong sẽ báo cho xưởng.") : T("Đã lưu.")}</p>}{p.reviewNote && <p className="msg err"><b>{T("Cần sửa")}</b>{p.reviewNote}</p>}<PostEditor key={`${draftKeyFor(user, `bai-xuong-${p.id}`) ?? 'preview'}:${p.updatedAt.toISOString()}`} draftKey={draftKeyFor(user, `bai-xuong-${p.id}`)} p={p} w={slug} kinds={['story', 'tutorial', 'tips', 'guide', 'travel']} villages={await villageOptions()} />
    <Sheet title={T("Xóa bài này?")} trigger={T("Xóa bài")} className="btn bad sm"><p>{T("Bài và mọi bình luận sẽ mất hẳn.")}</p><ActButton action={deletePost} hidden={{ w: slug, id: p.id }} className="btn bad">{T("Xóa hẳn")}</ActButton></Sheet></div></main>;
}
