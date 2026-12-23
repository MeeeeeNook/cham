import type { Metadata } from 'next';
import Link from 'next/link';
import { notFound } from 'next/navigation';
import { and, count, desc, eq } from 'drizzle-orm';
import { Share } from '@/components/client';
import { Bar, Empty, Kv, Photo, ProductCard, Thumb } from '@/components/ui';
import { artisans, db, passports, products, workshops } from '@/db';
import { craftName, num } from '@/lib/format';
export async function generateMetadata({ params }: { params: Promise<{ slug: string }> }): Promise<Metadata> {
  const w = await db.query.workshops.findFirst({ where: and(eq(workshops.slug, (await params).slug), eq(workshops.status, 'approved')), columns: { name: true, about: true, coverId: true } });
  return w ? { title: w.name, description: w.about.slice(0, 160), openGraph: { title: w.name, images: w.coverId ? [`/anh/${w.coverId}`] : [] } } : {};
}
export default async function Page({ params }: { params: Promise<{ slug: string }> }) {
  const w = await db.query.workshops.findFirst({ where: and(eq(workshops.slug, (await params).slug), eq(workshops.status, 'approved')), with: { village: true, artisans: { orderBy: artisans.createdAt } } });
  if (!w) notFound();
  const [items, [{ n }]] = await Promise.all([
    db.query.products.findMany({ where: and(eq(products.workshopId, w.id), eq(products.status, 'active')), orderBy: desc(products.createdAt), limit: 60, with: { images: { orderBy: (i, { asc }) => asc(i.position), limit: 1 }, workshop: true } }),
    db.select({ n: count() }).from(passports).where(eq(passports.workshopId, w.id)),
  ]);
  return <main className="page wide"><Bar title={w.name} back="/kham-pha"><Share title={w.name} /></Bar><div className="stack l">
    <div className="split stack"><div className="card flush" style={{ aspectRatio: '16/10' }}><span style={{ display: 'block', height: '100%' }} className="thumb"><Photo id={w.coverId} craft={w.craft} eager /></span></div>
      <div className="stack">{w.demo && <p className="msg info">Đây là cơ sở mẫu để dùng thử, không phải cơ sở thật.</p>}{w.about && <p className="pre">{w.about}</p>}
        <div className="card"><Kv rows={[['Nghề', craftName(w.craft)], ['Làng nghề', w.village && <Link className="link" href={`/lang-nghe/${w.village.slug}`}>{w.village.name}</Link>], ['Địa chỉ', `${w.address}, ${w.province}`], ['Từ năm', w.founded], ['Hộ chiếu đã cấp', num(n)]]} /></div></div></div>
    {w.artisans.length > 0 && <section className="stack"><h2>Người làm nghề</h2><div className="list">{w.artisans.map((a) => <div key={a.id} className="row top"><Thumb id={a.imageId} craft="khac" /><span className="grow"><b className="b">{a.name}</b>{a.title && <span className="small muted" style={{ display: 'block' }}>{a.title}{a.birthYear ? `, sinh năm ${a.birthYear}` : ''}</span>}{a.bio && <span className="small pre" style={{ display: 'block', marginTop: 4 }}>{a.bio}</span>}</span></div>)}</div></section>}
    <section className="stack"><h2>Sản phẩm</h2>{items.length ? <div className="grid">{items.map((p) => <ProductCard key={p.id} p={p} />)}</div> : <Empty title="Chưa đăng sản phẩm" />}</section>
  </div></main>;
}
