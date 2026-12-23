import Link from 'next/link';
import { and, desc, eq, inArray, or } from 'drizzle-orm';
import { Icon } from '@/components/icon';
import { Empty, PostCard, ProductCard, ShopCard } from '@/components/ui';
import { artisans, db, posts, products, villages, workshops } from '@/db';
import { getF, meta } from '@/lib/lang';
import { has, one, plain, type SP } from '@/lib/query';
import { makerHref, postWith, published, shown } from '@/lib/shop';
export const generateMetadata = meta('Tìm', 'Search');
export default async function Page({ searchParams }: { searchParams: SP }) {
  const { t, c, craftName, crafts } = await getF(), q = one((await searchParams).q).normalize('NFC').trim().slice(0, 80), k = q;
  const craft = q ? Object.entries(crafts).filter(([, v]) => (plain(q) === q.toLowerCase() ? plain(v) : v.toLowerCase()).includes(q.toLowerCase())).map(([x]) => x) : [];
  const [ps, ws, vs, as, ms] = q ? await Promise.all([
    db.query.products.findMany({ where: and(shown(), or(...[products.name, products.nameEn, products.summary, products.summaryEn, products.materials, products.materialsEn, products.technique, products.techniqueEn, products.pattern, products.patternEn].map((x) => has(x, k)), craft.length ? inArray(products.craft, craft) : undefined, inArray(products.workshopId, db.select({ id: workshops.id }).from(workshops).where(has(workshops.name, k))))), orderBy: desc(products.createdAt), limit: 24, with: { images: { orderBy: (i, { asc }) => asc(i.position), limit: 1 }, workshop: { columns: { name: true, province: true, demo: true } } } }),
    db.query.workshops.findMany({ where: and(eq(workshops.status, 'approved'), or(...[workshops.name, workshops.about, workshops.aboutEn, workshops.province, workshops.address].map((x) => has(x, k)), craft.length ? inArray(workshops.craft, craft) : undefined)), limit: 6, with: { village: true } }),
    db.select().from(villages).where(or(has(villages.name, k), has(villages.province, k), craft.length ? inArray(villages.craft, craft) : undefined)).limit(8),
    db.query.posts.findMany({ where: and(published, or(...[posts.title, posts.titleEn, posts.excerpt, posts.excerptEn, posts.body, posts.bodyEn].map((x) => has(x, k)))), orderBy: desc(posts.publishedAt), limit: 6, with: postWith }),
    db.select({ id: artisans.id, name: artisans.name, title: artisans.title, titleEn: artisans.titleEn, shop: workshops.name }).from(artisans).innerJoin(workshops, eq(workshops.id, artisans.workshopId)).where(and(eq(workshops.status, 'approved'), or(has(artisans.name, k), has(artisans.title, k), has(artisans.titleEn, k)))).limit(8),
  ]) : [[], [], [], [], []];
  const n = ps.length + ws.length + vs.length + as.length + ms.length;
  return <main className="wrap" style={{ paddingBottom: 40 }}><div className="head"><h1>{q ? t(`Kết quả cho “${q}”`, `Results for “${q}”`) : t('Tìm', 'Search')}</h1></div>
    <form action="/tim" role="search" className="inwrap" style={{ maxWidth: 560 }}><input className="in" type="search" name="q" defaultValue={q} autoFocus={!q} placeholder={t('Tìm món đồ, xưởng, làng, bài viết', 'Pieces, workshops, villages, articles')} aria-label={t('Tìm', 'Search')} enterKeyHint="search" style={{ paddingRight: 48 }} /><button className="ic" aria-label={t('Tìm', 'Search')}><Icon n="search" s={20} /></button></form>
    {!q ? <div className="chips" style={{ marginTop: 18 }}>{Object.entries(crafts).map(([x, v]) => <Link key={x} className="chip" href={`/san-pham?nghe=${x}`}>{v}</Link>)}</div> : !n ? <Empty title={t('Chưa tìm thấy gì', 'Nothing found')} text={t('Thử từ khác ngắn hơn, hoặc chụp ảnh món đồ để nhận diện.', 'Try a shorter word, or identify the piece by photo.')}><Link className="btn alt" href="/nhan-dien">{t('Nhận diện bằng ảnh', 'Identify by photo')}</Link></Empty> : <>
      {ps.length > 0 && <section className="sec"><h2 style={{ marginBottom: 14 }}>{t('Sản phẩm', 'Products')}</h2><div className="pgrid">{ps.map((p) => <ProductCard key={p.id} p={p} />)}</div></section>}
      {ws.length > 0 && <section className="sec"><h2 style={{ marginBottom: 14 }}>{t('Nhà bán', 'Workshops')}</h2><div className="sgrid">{ws.map((w) => <ShopCard key={w.id} w={w} />)}</div></section>}
      {ms.length > 0 && <section className="sec"><h2 style={{ marginBottom: 14 }}>{t('Nghệ nhân', 'Makers')}</h2><div className="agrid" style={{ gap: '16px 24px' }}>{ms.map((m) => <Link key={m.id} className="ac" href={makerHref(m)}><h3>{m.name}</h3><span className="m">{[c(m.title, m.titleEn), m.shop].filter(Boolean).join(', ')}</span></Link>)}</div></section>}
      {vs.length > 0 && <section className="sec"><h2 style={{ marginBottom: 14 }}>{t('Làng nghề', 'Craft villages')}</h2><div className="agrid" style={{ gap: '16px 24px' }}>{vs.map((v) => <Link key={v.id} className="ac" href={`/lang-nghe/${v.slug}`}><h3>{v.name}</h3><span className="m">{craftName(v.craft)}, {v.province}</span><p>{c(v.about, v.aboutEn).split('\n')[0]}</p></Link>)}</div></section>}
      {as.length > 0 && <section className="sec"><h2 style={{ marginBottom: 14 }}>{t('Bài viết', 'Articles')}</h2><div className="agrid">{as.map((p) => <PostCard key={p.id} p={p} />)}</div></section>}</>}</main>;
}
