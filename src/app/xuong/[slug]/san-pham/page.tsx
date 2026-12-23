import Link from 'next/link';
import { and, count, desc, eq, inArray } from 'drizzle-orm';
import { Icon } from '@/components/icon';
import { Bar, Empty, statusKind, Thumb } from '@/components/ui';
import { db, passports, products } from '@/db';
import { pageWorkshop } from '@/lib/auth';
import { money, PRODUCT_STATUS } from '@/lib/format';
export const metadata = { title: 'Sản phẩm' };
export default async function Page({ params }: { params: Promise<{ slug: string }> }) {
  const { workshop: w } = await pageWorkshop((await params).slug), b = `/xuong/${w.slug}`;
  const ps = await db.query.products.findMany({ where: eq(products.workshopId, w.id), orderBy: desc(products.updatedAt), limit: 300, with: { images: { orderBy: (i, { asc }) => asc(i.position), limit: 1 } } });
  const n = new Map(ps.length ? (await db.select({ id: passports.productId, n: count() }).from(passports).where(and(eq(passports.workshopId, w.id), inArray(passports.productId, ps.map((p) => p.id)))).groupBy(passports.productId)).map((r) => [r.id, r.n]) : []);
  return <main className="page"><Bar title="Sản phẩm"><Link className="btn sm" href={`${b}/san-pham/moi`}><Icon n="plus" s={20} />Thêm</Link></Bar>
    {ps.length ? <div className="list">{ps.map((p) => <Link key={p.id} href={`${b}/san-pham/${p.id}`}><Thumb id={p.images[0]?.imageId} craft={p.craft} /><span className="grow"><b className="b">{p.name}</b><span className="small muted" style={{ display: 'block' }}>{p.forSale && p.price != null ? `${money(p.price)}, còn ${p.stock}` : 'Không bán trên CHẠM'}</span><span className="small muted">{n.get(p.id) ?? 0} hộ chiếu</span></span>{p.status !== 'active' && <span className={`tag ${statusKind(p.status)}`}>{PRODUCT_STATUS[p.status]}</span>}</Link>)}</div> : <Empty title="Chưa có sản phẩm" text="Chụp ảnh, nói vài câu về món đồ là đủ để bắt đầu." craft={w.craft}><Link className="btn" href={`${b}/san-pham/moi`}>Thêm sản phẩm</Link></Empty>}</main>;
}
