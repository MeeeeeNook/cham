import type { Metadata } from 'next';
import Link from 'next/link';
import { notFound } from 'next/navigation';
import { and, desc, eq, inArray } from 'drizzle-orm';
import { Icon } from '@/components/icon';
import { Bar, ProductCard, Thumb } from '@/components/ui';
import { db, products, villages, workshops } from '@/db';
import { getF } from '@/lib/lang';

export async function generateMetadata({ params }: { params: Promise<{ slug: string }> }): Promise<Metadata> {
  const v = await db.query.villages.findFirst({ where: eq(villages.slug, (await params).slug), columns: { name: true, about: true } });
  return v ? { title: v.name, description: v.about } : {};
}
export default async function Page({ params }: { params: Promise<{ slug: string }> }) {
  const { c, craftName, lang, t } = await getF();
  const v = await db.query.villages.findFirst({ where: eq(villages.slug, (await params).slug), with: { workshops: { where: eq(workshops.status, 'approved') } } });
  if (!v) notFound();
  const items = v.workshops.length ? await db.query.products.findMany({ where: and(eq(products.status, 'active'), inArray(products.workshopId, v.workshops.map((w) => w.id))), orderBy: desc(products.createdAt), limit: 12, with: { images: { orderBy: (i, { asc }) => asc(i.position), limit: 1 }, workshop: true } }) : [];
  return <main className="page wide"><Bar title={v.name} back="/lang-nghe" /><div className="stack l">
    <div className="stack s"><p className="b">{craftName(v.craft)}, {v.province}</p><p className="pre">{c(v.about, v.aboutEn)}</p></div>
    <section className="stack"><h2>{t('Cơ sở tại đây', 'Workshops here')}</h2>{v.workshops.length ? <div className="list">{v.workshops.map((w) => <Link key={w.id} href={`/co-so/${w.slug}`}><Thumb id={w.coverId} craft={w.craft} /><span className="grow"><b className="b">{w.name}</b><span className="small muted" style={{ display: 'block' }}>{w.address}</span></span><Icon n="next" s={20} /></Link>)}</div> : <div className="card stack"><p>{t(`Chưa có cơ sở nào ở ${v.name} dùng CHẠM.`, `No workshop in ${v.name} is on CHẠM yet.`)}</p><Link className="btn alt" href="/xuong/mo">{t('Tôi có cơ sở ở đây', 'I have a workshop here')}</Link></div>}</section>
    {items.length > 0 && <section className="stack"><h2>{t('Sản phẩm', 'Products')}</h2><div className="grid">{items.map((p) => <ProductCard key={p.id} p={p} />)}</div></section>}
  </div></main>;
}
