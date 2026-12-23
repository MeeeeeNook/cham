import { draftKeyFor } from '@/lib/draft-key';
import Link from 'next/link';
import { notFound } from 'next/navigation';
import { and, eq, isNull } from 'drizzle-orm';
import { deletePost } from '@/actions/community';
import { ActButton, Sheet } from '@/components/client';
import { PostEditor } from '@/components/post-editor';
import { Crumbs, statusKind } from '@/components/ui';
import { db, posts } from '@/db';
import { pageUser } from '@/lib/auth';
import { getF, meta } from '@/lib/lang';
import { POST_STATUS } from '@/lib/posts';
import { one, type SP } from '@/lib/query';
import { villageOptions } from '@/lib/shop';
import { isId } from '@/lib/util';
export const generateMetadata = meta('Sửa bài', 'Edit post');
export default async function Page({ params, searchParams }: { params: Promise<{ id: string }>; searchParams: SP }) {
  const { t } = await getF(), { id } = await params, u = await pageUser(`/viet/${id}`);
  const [p] = isId(id) ? await db.select().from(posts).where(and(eq(posts.id, id), eq(posts.authorId, u.id), isNull(posts.workshopId))) : [];
  if (!p) notFound();
  return <main className="wrap" style={{ maxWidth: 940, paddingBottom: 48 }}><Crumbs items={[[t('Bài viết của tôi', 'My posts'), '/viet'], [p.title]]} /><div className="stack" style={{ paddingBottom: 14 }}><div className="row wrap"><h1 className="grow">{t('Sửa bài', 'Edit post')}</h1><span className={`tag ${statusKind(p.status === 'published' ? 'approved' : p.status)}`}>{t(...POST_STATUS[p.status])}</span>{p.status === 'published' && <Link className="btn alt sm" href={`/bai/${p.slug}`}>{t('Xem bài', 'View')}</Link>}</div>
    {one((await searchParams).luu) && <p className="msg ok" role="status">{p.status === 'pending' ? t('Đã gửi. CHẠM đọc xong sẽ báo cho bạn.', 'Submitted. We will let you know once we have read it.') : t('Đã lưu.', 'Saved.')}</p>}{p.reviewNote && <p className="msg err"><b>{t('Cần sửa', 'Needs changes')}</b>{p.reviewNote}</p>}{p.status === 'published' && <p className="msg info">{t('Sửa bài đã đăng thì bài tạm ẩn trong lúc chờ duyệt lại.', 'If you edit a published post it is hidden until we review it again.')}</p>}</div>
    <PostEditor key={`${draftKeyFor(u, `bai-${p.id}`) ?? 'preview'}:${p.updatedAt.toISOString()}`} draftKey={draftKeyFor(u, `bai-${p.id}`)} p={p} villages={await villageOptions()} />
    <div style={{ paddingTop: 20 }}><Sheet title={t('Xóa bài này?', 'Delete this post?')} trigger={t('Xóa bài', 'Delete post')} className="btn bad sm"><p>{t('Bài và mọi bình luận sẽ mất hẳn.', 'The post and all its comments will be gone for good.')}</p><ActButton action={deletePost} hidden={{ id: p.id }} className="btn bad">{t('Xóa hẳn', 'Delete')}</ActButton></Sheet></div></main>;
}
