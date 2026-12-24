import Link from 'next/link';
import { and, desc, eq, inArray } from 'drizzle-orm';
import { Bar, Empty, PostCard, ProductCard, ShopCard } from '@/components/ui';
import { db, favorites, follows, posts, reactions } from '@/db';
import { pageUser } from '@/lib/auth';
import { getF, meta } from '@/lib/lang';
import { postWith } from '@/lib/shop';
export const generateMetadata = meta('Đã lưu, đang theo dõi', 'Saved and following');
export default async function Page() {
  const { t } = await getF(), u = await pageUser('/yeu-thich');
  const [fs, ws, saved] = await Promise.all([
    db.query.favorites.findMany({ where: eq(favorites.userId, u.id), orderBy: desc(favorites.createdAt), limit: 100, with: { product: { with: { images: { orderBy: (i, { asc }) => asc(i.position), limit: 1 }, workshop: true } } } }).then((r) => r.filter((f) => f.product.status === 'active' && f.product.workshop.status === 'approved')),
    db.query.follows.findMany({ where: eq(follows.userId, u.id), limit: 60, with: { workshop: { with: { village: true } } } }).then((r) => r.filter((f) => f.workshop.status === 'approved')),
    db.select({ id: reactions.postId }).from(reactions).where(and(eq(reactions.userId, u.id), eq(reactions.kind, 'save'))).limit(60)]);
  const ps = saved.length ? await db.query.posts.findMany({ where: and(inArray(posts.id, saved.map((x) => x.id)), eq(posts.status, 'published')), orderBy: desc(posts.publishedAt), with: postWith }) : [];
  return <main className="page wide"><Bar title={t('Đã lưu, đang theo dõi', 'Saved and following')} back="/tai-khoan" /><div className="stack l">
    {fs.length > 0 && <section className="stack"><h2>{t('Món đã lưu', 'Saved pieces')}</h2><div className="pgrid">{fs.map((f) => <ProductCard key={f.productId} p={f.product} />)}</div></section>}
    {ws.length > 0 && <section className="stack"><h2>{t('Xưởng đang theo dõi', 'Workshops you follow')}</h2><div className="sgrid">{ws.map((f) => <ShopCard key={f.workshopId} w={f.workshop} />)}</div></section>}
    {ps.length > 0 && <section className="stack"><h2>{t('Bài lưu đọc sau', 'Saved articles')}</h2><div className="agrid">{ps.map((x) => <PostCard key={x.id} p={x} />)}</div></section>}
    {!fs.length && !ws.length && !ps.length && <Empty title={t('Chưa lưu gì', 'Nothing saved yet')} text={t('Bấm Lưu ở trang sản phẩm, Theo dõi ở trang xưởng, hoặc Lưu đọc sau ở cuối bài viết.', 'Choose Save on a product, Follow on a workshop, or Save for later at the end of an article.')} craft="non"><Link className="btn" href="/san-pham">{t('Xem sản phẩm', 'Browse products')}</Link></Empty>}</div></main>;
}
