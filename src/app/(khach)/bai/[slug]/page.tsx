import { indexingMetadata } from '@/lib/demo-seo';
import { articleIndexableSql } from '@/lib/demo-seo-db';
import { isRealAdmin, publicAuthorName } from '@/lib/admin-role';
import type { Metadata } from 'next';
import Link from 'next/link';
import { notFound } from 'next/navigation';
import { cache } from 'react';
import { and, asc, desc, eq, ne, or } from 'drizzle-orm';
import { comment, dropComment, flagComment, react } from '@/actions/community';
import { ActButton, Field, Form, Images, Share, Submit } from '@/components/client';
import { Icon } from '@/components/icon';
import { ArticleReadPing } from '@/components/article-read-ping';
import { eligibleArticleViewer } from '@/lib/article-engagement';
import { eligiblePublicLikes } from '@/lib/article-engagement-db';
import { Md } from '@/components/md';
import { PublicTranslation } from '@/components/public-translation';
import { byline, Crumbs, PostCard, ProductCard } from '@/components/ui';
import { comments, db, posts, products, reactions, users, workshops } from '@/db';
import { getUser } from '@/lib/auth';
import { getF } from '@/lib/lang';
import { kindName, minutes } from '@/lib/posts';
import { siteUrl } from '@/lib/passport';
import { sourceHash } from '@/lib/public-translation';
import { postWith, published, shown } from '@/lib/shop';
type Props = { params: Promise<{ slug: string }> };
const load = cache((slug: string) => db.query.posts.findFirst({ where: and(eq(posts.slug, slug), published), with: { workshop: true, village: true, author: { columns: { name: true, role: true, demo: true, guest: true, locked: true } } } }));
export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const slug=(await params).slug,{c}=await getF();
  // Only the SQL eligibility boolean leaves the private author join.
  const [p]=await db.select({title:posts.title,titleEn:posts.titleEn,excerpt:posts.excerpt,excerptEn:posts.excerptEn,coverId:posts.coverId,indexable:articleIndexableSql}).from(posts).leftJoin(workshops,eq(workshops.id,posts.workshopId)).leftJoin(users,eq(users.id,posts.authorId)).where(and(eq(posts.slug,slug),published)).limit(1);
  return p ? { ...indexingMetadata(p.indexable===true), title: c(p.title, p.titleEn), description: c(p.excerpt, p.excerptEn), openGraph: { type: 'article', title: c(p.title, p.titleEn), description: c(p.excerpt, p.excerptEn), images: p.coverId ? [`/anh/${p.coverId}`] : [] } } : {};
}
export default async function Page({ params }: Props) {
  const f = await getF(), { c, day, en, t, num } = f, p = await load((await params).slug);
  if (!p) notFound();
  const u = await getUser(), demo = p.demo || !!p.workshop?.demo;
  const [cs, rs, mine, more, items] = await Promise.all([
    db.query.comments.findMany({ where: and(eq(comments.postId, p.id), eq(comments.hidden, false)), orderBy: asc(comments.createdAt), limit: 200, with: { user: { columns: { name: true, role: true, demo: true, guest: true, locked: true } } } }),
    db.select({ n: eligiblePublicLikes }).from(posts).where(eq(posts.id,p.id)),
    u ? db.select({ k: reactions.kind }).from(reactions).where(and(eq(reactions.postId, p.id), eq(reactions.userId, u.id))) : [],
    db.query.posts.findMany({ where: and(published, ne(posts.id, p.id), or(eq(posts.kind, p.kind), p.craft ? eq(posts.craft, p.craft) : undefined)), orderBy: [desc(p.craft ? eq(posts.craft, p.craft) : eq(posts.kind, p.kind)), desc(posts.publishedAt)], limit: 3, with: postWith }),
    p.craft || p.workshopId ? db.query.products.findMany({ where: and(shown(), p.workshopId ? eq(products.workshopId, p.workshopId) : eq(products.craft, p.craft)), orderBy: desc(products.createdAt), limit: 4, with: { images: { orderBy: (i, { asc: a }) => a(i.position), limit: 1 }, workshop: { columns: { name: true, province: true, demo: true } } } }) : [],
  ]);
  const liked = mine.some((m) => m.k === 'like'), saved = mine.some((m) => m.k === 'save'), who = byline(p), login = `/dang-nhap?tiep=/bai/${p.slug}`;
  return <main className="wrap article-page"><Crumbs items={[[t('Khám phá', 'Explore'), '/kham-pha'], [kindName(f, p.kind), `/kham-pha?loai=${p.kind}`], [c(p.title, p.titleEn)]]} /><article className="art">{!demo && eligibleArticleViewer(u,p.authorId) && <ArticleReadPing postId={p.id} />}<h1>{c(p.title, p.titleEn)}</h1>{demo && <p className="small muted">{t("Bài minh họa, không tính vào chỉ số lượt mở đủ điều kiện.", "Demo article, excluded from qualified opening metrics.")}</p>}{p.excerpt && <p className="ex">{c(p.excerpt, p.excerptEn)}</p>}
    <div className="au"><span className="ava">{who.trim().split(' ').at(-1)![0]}</span><span className="grow">{p.workshop ? <Link href={`/nha-ban/${p.workshop.slug}`}><b>{who}</b></Link> : <b>{who}</b>}{day(p.publishedAt!)}{minutes(p.body) > 1 && t(`, ${minutes(p.body)} phút đọc`, `, ${minutes(p.body)} min read`)}</span><Share title={c(p.title, p.titleEn)} className="btn alt sm"><Icon n="share" s={17} />{t('Chia sẻ', 'Share')}</Share></div>
    {p.coverId && <div className="cv"><img src={`/anh/${p.coverId}`} alt="" /></div>}{en && !p.bodyEn && <p className="msg info">This post is only in Vietnamese for now. <a className="link" href={`https://translate.google.com/translate?sl=vi&tl=en&u=${encodeURIComponent(`${await siteUrl()}/bai/${p.slug}`)}`} target="_blank" rel="noreferrer">Read it in Google Translate</a></p>}<Md text={c(p.body, p.bodyEn)} />
    {p.tags.length > 0 && <p className="tags">{p.tags.map((x) => <Link key={x} href={`/kham-pha?tu=${encodeURIComponent(x)}`}>#{x.replace(/\s+/g, '')}</Link>)}</p>}
    <div className="acts" style={{ borderTop: '1px solid var(--line)', paddingTop: 16 }}>{u ? <><ActButton action={react} hidden={{ id: p.id, kind: 'like' }} className={liked ? 'btn' : 'btn alt'}><Icon n="heart" s={19} />{t('Hữu ích', 'Helpful')}{!demo && rs[0].n > 0 && ` (${num(rs[0].n)})`}</ActButton><ActButton action={react} hidden={{ id: p.id, kind: 'save' }} className={saved ? 'btn' : 'btn alt'}>{saved ? t('Đã lưu', 'Saved') : t('Lưu đọc sau', 'Save for later')}</ActButton></> : <Link className="btn alt" href={login}><Icon n="heart" s={19} />{t('Hữu ích', 'Helpful')}{!demo && rs[0].n > 0 && ` (${num(rs[0].n)})`}</Link>}{p.village && <Link className="btn alt" href={`/lang-nghe/${p.village.slug}`}>{t(`Xem làng ${p.village.name}`, `See ${p.village.name}`)}</Link>}</div>
    <section id="binh-luan" className="stack" style={{ paddingTop: 18, scrollMarginTop: 90 }}><h2>{cs.length ? t(`${cs.length} bình luận`, `${cs.length} comment${cs.length > 1 ? 's' : ''}`) : t('Bình luận', 'Comments')}</h2>
      {u ? <Form action={comment} hidden={{ id: p.id }} reset><Field label={t('Viết bình luận', 'Write a comment')} name="body" area rows={3} maxLength={1500} /><Images name="image" max={1} label={t('Kèm ảnh, nếu có', 'Add a photo if you like')} /><Submit className="btn">{t('Gửi', 'Post')}</Submit></Form> : <p className="muted"><Link className="link" href={login}>{t('Đăng nhập', 'Sign in')}</Link> {t('để bình luận.', 'to comment.')}</p>}
      {cs.length > 0 && <ul className="cm">{cs.map((x) => <li key={x.id}><span className="ava">{x.user.name.trim().split(' ').at(-1)![0].toUpperCase()}</span><div><p><b>{publicAuthorName(x.user)}</b>{x.user.demo && <span className="m"> · {t('Minh họa','Demo')}</span>} <span className="m">{f.ago(x.createdAt)}</span></p><p className="pre">{x.body}</p>{en && <PublicTranslation key={sourceHash({ body: x.body })} target={{ kind: 'comment', id: x.id, parentId: p.id }} />}{x.imageId && <img src={`/anh/${x.imageId}`} alt="" loading="lazy" />}{u && u.id !== x.userId && !isRealAdmin(u) && <ActButton action={flagComment} hidden={{ id: x.id }} className="link small ghostb">{t('Báo xấu', 'Report')}</ActButton>}{u && (u.id === x.userId || isRealAdmin(u)) && <ActButton action={dropComment} hidden={{ id: x.id }} className="link small ghostb">{t('Xóa', 'Delete')}</ActButton>}</div></li>)}</ul>}</section></article>
    {items.length > 0 && <section className="sec"><div className="sh" style={{ marginBottom: 16 }}><h2>{p.workshop ? t('Đồ của xưởng này', 'From this workshop') : t('Món đồ liên quan', 'Related pieces')}</h2></div><div className="pgrid">{items.map((x) => <ProductCard key={x.id} p={x} />)}</div></section>}
    {more.length > 0 && <section className="sec" style={{ paddingTop: 0 }}><h2 style={{ marginBottom: 16 }}>{t('Đọc tiếp', 'Keep reading')}</h2><div className="agrid">{more.map((x) => <PostCard key={x.id} p={x} />)}</div></section>}</main>;
}
