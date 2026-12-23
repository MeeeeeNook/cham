import Link from 'next/link';
import { and, count, desc, eq, inArray, isNull } from 'drizzle-orm';
import { Icon } from '@/components/icon';
import { Crumbs, Empty, PostCard, statusKind, Thumb } from '@/components/ui';
import { comments, db, posts, reactions } from '@/db';
import { pageUser } from '@/lib/auth';
import { getF, meta } from '@/lib/lang';
import { kindName, POST_STATUS } from '@/lib/posts';
import { postWith, published } from '@/lib/shop';
export const generateMetadata = meta('Bài viết của tôi', 'My posts');
export default async function Page() {
  const f = await getF(), { t, c, day, num } = f, u = await pageUser('/viet');
  const ps = await db.select().from(posts).where(and(eq(posts.authorId, u.id), isNull(posts.workshopId))).orderBy(desc(posts.updatedAt)).limit(100), ids = ps.map((p) => p.id);
  const [cm, lk, saved] = await Promise.all([ids.length ? db.select({ id: comments.postId, n: count() }).from(comments).where(inArray(comments.postId, ids)).groupBy(comments.postId) : [], ids.length ? db.select({ id: reactions.postId, n: count() }).from(reactions).where(and(inArray(reactions.postId, ids), eq(reactions.kind, 'like'))).groupBy(reactions.postId) : [], db.query.posts.findMany({ where: and(published, inArray(posts.id, db.select({ id: reactions.postId }).from(reactions).where(and(eq(reactions.userId, u.id), eq(reactions.kind, 'save'))))), limit: 12, with: postWith })]);
  const n = (a: { id: string; n: number }[], id: string) => a.find((x) => x.id === id)?.n ?? 0;
  return <main className="wrap" style={{ paddingBottom: 48 }}><Crumbs items={[[t('Khám phá', 'Explore'), '/kham-pha'], [t('Bài viết của tôi', 'My posts')]]} /><div className="head" style={{ paddingTop: 4 }}><div className="sh"><h1>{t('Bài viết của tôi', 'My posts')}</h1><Link className="btn" style={{ color: '#fff' }} href="/viet/moi"><Icon n="plus" s={18} />{t('Viết bài', 'Write a post')}</Link></div></div>
    {ps.length ? <div className="list">{ps.map((p) => <Link key={p.id} href={`/viet/${p.id}`}><Thumb id={p.coverId} craft={p.craft || 'khac'} /><span className="grow"><b className="b">{c(p.title, p.titleEn)}</b><span className="small muted" style={{ display: 'block' }}>{kindName(f, p.kind)}, {day(p.updatedAt)}{p.status === 'published' ? t(`. ${num(p.views)} lượt đọc, ${n(lk, p.id)} hữu ích, ${n(cm, p.id)} bình luận`, `. ${num(p.views)} reads, ${n(lk, p.id)} helpful, ${n(cm, p.id)} comments`) : ''}</span></span><span className={`tag ${statusKind(p.status === 'published' ? 'approved' : p.status === 'hidden' ? 'archived' : p.status)}`}>{t(...POST_STATUS[p.status])}</span></Link>)}</div>
      : <Empty title={t('Bạn chưa viết bài nào', 'You have not written anything yet')} text={t('Khoe một món đồ trong nhà, hỏi cách sửa, hay kể chuyến đi làng nghề của bạn.', 'Share a piece you own, ask how to repair one, or tell us about a village you visited.')}><Link className="btn" href="/viet/moi">{t('Viết bài đầu tiên', 'Write your first post')}</Link></Empty>}
    {saved.length > 0 && <section className="sec"><h2 style={{ marginBottom: 14 }}>{t('Đã lưu đọc sau', 'Saved for later')}</h2><div className="agrid">{saved.map((p) => <PostCard key={p.id} p={p} />)}</div></section>}</main>;
}
