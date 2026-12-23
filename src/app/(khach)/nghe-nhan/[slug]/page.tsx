import { indexingMetadata, workshopIndexable } from '@/lib/demo-seo';
import type { Metadata } from 'next';
import Link from 'next/link';
import { notFound } from 'next/navigation';
import { cache } from 'react';
import { and, count, desc, eq, like, ne, sql } from 'drizzle-orm';
import { AskSheet } from '@/components/ask';
import { Crumbs, PostCard, ProductCard } from '@/components/ui';
import { artisans, db, passports, posts, products } from '@/db';
import { getF } from '@/lib/lang';
import { makerHref, makerKey, postWith } from '@/lib/shop';
type Props = { params: Promise<{ slug: string }> };
const load = cache(async (slug: string) => { const k = makerKey(slug); return k ? db.query.artisans.findFirst({ where: like(sql`${artisans.id}::text`, `${k}%`), with: { workshop: { with: { village: true } } } }) : undefined; });
export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const a = await load((await params).slug), { c, t } = await getF();
  return a ? { ...indexingMetadata(workshopIndexable(a.workshop)), title: a.workshop.demo?t(a.name+" (minh họa)",a.name+" (demo)"):a.name, description: a.workshop.demo?t("Nhân vật hư cấu, thuộc xưởng minh họa CHẠM.","Fictional person from a CHẠM demonstration workshop."):c(a.bio, a.bioEn).slice(0, 160) || a.workshop.name } : {};
}
export default async function Page({ params }: Props) {
  const { c, craftName, num, t } = await getF(), a = await load((await params).slug);
  if (!a || a.workshop.status !== 'approved') notFound();
  const w = a.workshop, year = new Date().getFullYear();
  const [items, [{ n }], ps, mates] = await Promise.all([
    db.query.products.findMany({ where: and(eq(products.artisanId, a.id), eq(products.status, 'active')), orderBy: desc(products.createdAt), limit: 40, with: { images: { orderBy: (i, { asc }) => asc(i.position), limit: 1 }, workshop: { columns: { name: true, province: true, demo: true } } } }),
    db.select({ n: count() }).from(passports).innerJoin(products, eq(products.id, passports.productId)).where(eq(products.artisanId, a.id)),
    db.query.posts.findMany({ where: and(eq(posts.workshopId, w.id), eq(posts.status, 'published')), orderBy: desc(posts.publishedAt), limit: 3, with: postWith }),
    db.select({ id: artisans.id, name: artisans.name, title: artisans.title, titleEn: artisans.titleEn }).from(artisans).where(and(eq(artisans.workshopId, w.id), ne(artisans.id, a.id))).limit(6)]);
  const facts = ([[t('Nghề', 'Craft'), craftName(w.craft)], [t('Xưởng', 'Workshop'), w.name], [t('Làng', 'Village'), w.village?.name], [t('Sinh năm', 'Born'), a.birthYear ? t(`${a.birthYear}, ${year - a.birthYear} tuổi`, `${a.birthYear}, aged ${year - a.birthYear}`) : ''], [t('Món mang tên', 'Pieces signed'), n ? t(`${num(n)} chiếc có hộ chiếu`, `${num(n)} with passports`) : '']] as [string, string | undefined][]).filter(([, v]) => v);
  return <main className="wrap" style={{ paddingBottom: 40 }}><Crumbs items={[[t('Nghệ nhân', 'Makers'), '/nghe-nhan'], [a.name]]} />
    {w.demo&&<p className="msg warn" role="note">{t('Hồ sơ nghệ nhân minh họa: nhân vật và tiểu sử hư cấu, không phải nghệ nhân đã xác minh.','Demonstration maker profile: fictional person and biography, not a verified artisan.')}</p>}<div className="mkh"><span className="fa">{a.imageId ? <img src={`/anh/${a.imageId}`} alt={a.name} /> : a.name.trim().split(' ').at(-1)![0]}</span><div className="stack"><div className="stack s"><h1>{a.name}</h1><p className="muted">{[c(a.title, a.titleEn), w.name].filter(Boolean).join(', ')}</p></div>{a.bio && <div className="read">{c(a.bio, a.bioEn)}</div>}<div className="acts"><Link className="btn alt" href={`/nha-ban/${w.slug}`}>{t('Xem xưởng', 'See the workshop')}</Link><AskSheet workshop={w.id} className="btn alt" trigger={t('Nhắn cho xưởng', 'Message the workshop')} /></div></div>
      <dl className="sp">{facts.map(([k, v]) => <div key={k} style={{ display: 'contents' }}><dt>{k}</dt><dd>{v}</dd></div>)}</dl></div>
    {items.length > 0 && <section className="sec"><h2 style={{ marginBottom: 16 }}>{w.demo?t('Món đồ minh họa','Illustrative products'):t(`Món do ${a.name} làm`, `Made by ${a.name}`)}</h2><div className="pgrid">{items.map((p) => <ProductCard key={p.id} p={p} own />)}</div></section>}
    {mates.length > 0 && <section className="sec" style={{ paddingTop: 0 }}><h2 style={{ marginBottom: 12 }}>{t('Cùng xưởng', 'Also in this workshop')}</h2><p>{mates.map((m, i) => <span key={m.id}>{i > 0 && ', '}<Link className="link" href={makerHref(m)}>{m.name}</Link>{m.title && ` (${c(m.title, m.titleEn).toLowerCase()})`}</span>)}</p></section>}
    {ps.length > 0 && <section className="sec" style={{ paddingTop: 0 }}><h2 style={{ marginBottom: 16 }}>{t('Bài viết của xưởng', 'From the workshop')}</h2><div className="agrid">{ps.map((p) => <PostCard key={p.id} p={p} />)}</div></section>}</main>;
}
