import type { Metadata } from 'next';
import Link from 'next/link';
import { notFound } from 'next/navigation';
import { and, desc, eq, inArray, ne, or } from 'drizzle-orm';
import { Crumbs, Photo, PostCard, ProductCard, ShopCard } from '@/components/ui';
import { db, posts, products, villages, workshops } from '@/db';
import { getF } from '@/lib/lang';
import { VISIT } from '@/lib/visit';
import { countBy, postWith, published } from '@/lib/shop';
import { villageWorkshopPhoto, workshopMatchesVillage } from '@/lib/relevance';
import { isHanoiHeritageVillageSlug } from '@/lib/hanoi-heritage-data';
import { villageEditorialPhoto } from '@/lib/village-editorial-photo';
type Props = { params: Promise<{ slug: string }> };
export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const v = await db.query.villages.findFirst({ where: eq(villages.slug, (await params).slug) }), { c } = await getF();
  return v ? { title: v.name, description: c(v.about, v.aboutEn).split('\n')[0] } : {};
}
export default async function Page({ params }: Props) {
  const { c, craftName, t } = await getF();
  const v = await db.query.villages.findFirst({ where: eq(villages.slug, (await params).slug), with: { workshops: { where: eq(workshops.status, 'approved'), with: { village: true } } } });
  if (!v) notFound();
  const local = v.workshops.filter(w => workshopMatchesVillage(v,w));
  const ids = local.map((w) => w.id);
  const plan = VISIT[v.slug] as (typeof VISIT)[string] | undefined;
  const [items, ps, ns, near, by] = await Promise.all([
    ids.length ? db.query.products.findMany({ where: and(eq(products.status, 'active'), eq(products.craft, v.craft), inArray(products.workshopId, ids)), orderBy: desc(products.createdAt), limit: 12, with: { images: { orderBy: (i, { asc }) => asc(i.position), limit: 1 }, workshop: { columns: { name: true, province: true, demo: true } } } }) : [],
    db.query.posts.findMany({ where: and(published, or(eq(posts.villageId, v.id), and(eq(posts.craft, v.craft), ne(posts.kind, 'travel')))), orderBy: [desc(eq(posts.villageId, v.id)), desc(posts.publishedAt)], limit: 6, with: postWith }), countBy(),
    db.query.villages.findMany({ where: eq(villages.craft, v.craft), limit: 6 }), plan?.near.length ? db.select({ slug: villages.slug, name: villages.name }).from(villages).where(inArray(villages.slug, plan.near)) : [],
  ]);
  const [lead, ...rest] = c(v.about, v.aboutEn).split('\n\n'), trip = ps.find((p) => p.kind === 'travel' && p.villageId === v.id), pic = villageWorkshopPhoto(local) ?? (isHanoiHeritageVillageSlug(v.slug) ? undefined : ps.find(p => p.villageId === v.id && p.craft === v.craft && p.coverId && (!p.workshopId || ids.includes(p.workshopId)))?.coverId);
  const editorial = villageEditorialPhoto(v.slug);
  return <main className="wrap"><Crumbs items={[[t('Làng nghề', 'Craft villages'), '/lang-nghe'], [craftName(v.craft), `/lang-nghe?nghe=${v.craft}`], [v.name]]} /><div className="vhead"><div className="stack"><div className="stack s"><h1>{t(`Làng ${v.name}`, v.name)}</h1><p className="muted">{craftName(v.craft)}, {v.province}</p></div>{rest.length > 0 ? <><p className="ld">{lead}</p><div className="read">{rest.join('\n\n')}</div></> : <p className="read">{lead}</p>}<div className="acts"><a className="btn alt" target="_blank" rel="noreferrer" href={`https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(`làng nghề ${v.name}, ${v.province}`)}`}>{t('Xem đường đi', 'Get directions')}</a>{trip && <Link className="btn alt" href={`/bai/${trip.slug}`}>{t('Đọc bài đi làng này', 'Read the travel guide')}</Link>}</div></div>{editorial ? <figure className="village-editorial"><img src={`/mau/villages/${editorial.filename}`} alt={c(editorial.caption[0], editorial.caption[1])} width={editorial.dimensions[0]} height={editorial.dimensions[1]} /><figcaption><strong>{c(editorial.caption[0], editorial.caption[1])}</strong><p className="small muted">{t('Ảnh của', 'Photo by')} {editorial.artist} · <a className="link" href={editorial.filePage} rel="noreferrer">{t('Ảnh gốc', 'Original image')}</a> · <a className="link" href={editorial.licenseUrl} rel="noreferrer">{editorial.license}</a> · {t('Đã thu nhỏ và mã hóa lại JPEG.', 'Resized and JPEG re-encoded.')}</p></figcaption></figure> : <span className="im"><Photo id={pic} craft={v.craft} alt="" eager /></span>}</div>
    {plan && <section className="plan" style={{ marginBottom: 26 }}><h2>{t('Lên kế hoạch đi thăm', 'Plan your visit')}</h2><dl><div><dt>{t('Đường đi', 'Getting there')}</dt><dd>{c(...plan.how)}</dd></div><div><dt>{t('Nên dành', 'Allow')}</dt><dd>{c(...plan.time)}</dd></div><div><dt>{t('Đi lúc nào', 'When to go')}</dt><dd>{c(...plan.best)}</dd></div>{by.length > 0 && <div><dt>{t('Đi cùng được', 'Combine with')}</dt><dd>{by.map((x, i) => <span key={x.slug}>{i > 0 && ', '}<Link className="link" href={`/lang-nghe/${x.slug}`}>{x.name}</Link></span>)}</dd></div>}</dl><p className="small muted">{t('Khoảng cách và thời gian là ước chừng.', 'Distances and times are approximate.')} <Link className="link" href="/kham-pha/lich">{t('Xem lịch hội làng và phiên chợ', 'See festivals and market days')}</Link></p></section>}
    <section className="sec" style={{ paddingTop: 12 }}><h2 style={{ marginBottom: 14 }}>{t('Xưởng ở đây', 'Workshops here')}</h2>{local.length ? <div className="sgrid">{local.map((w) => <ShopCard key={w.id} w={w} n={ns.get(w.id)} />)}</div> : <div className="ss" style={{ justifyItems: 'start' }}><p>{t(`Chưa có hồ sơ xưởng khớp với làng ${v.name} trên CHẠM.`, `No workshop profile matching ${v.name} is on CHẠM yet.`)}</p><Link className="btn alt" href="/xuong">{t('Tôi có xưởng ở đây', 'I have a workshop here')}</Link></div>}</section>
    {items.length > 0 && <section className="sec"><h2 style={{ marginBottom: 14 }}>{t('Đồ làm ở đây', 'Made here')}</h2><div className={`pgrid ${items.length % 5 === 0 ? 'five' : ''}`}>{items.map((p) => <ProductCard key={p.id} p={p} />)}</div></section>}
    {ps.length > 0 && <section className="sec"><h2 style={{ marginBottom: 14 }}>{t('Đọc thêm', 'Read more')}</h2><div className="agrid">{ps.map((p) => <PostCard key={p.id} p={p} />)}</div></section>}
    {near.length > 1 && <section className="sec"><h2 style={{ marginBottom: 10 }}>{t('Làng cùng nghề', 'Villages with the same craft')}</h2><p>{near.filter((x) => x.id !== v.id).map((x, i) => <span key={x.id}>{i > 0 && ', '}<Link className="link" href={`/lang-nghe/${x.slug}`}>{x.name}</Link></span>)}</p></section>}</main>;
}
