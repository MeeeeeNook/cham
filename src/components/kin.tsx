import Link from 'next/link';
import { and, desc, eq, ne } from 'drizzle-orm';
import { db, products } from '@/db';
import { kinOf } from '@/lib/kin';
import { getF } from '@/lib/lang';
import { shown } from '@/lib/shop';
import { ProductCard } from './ui';
/** Món khác của chính xưởng này đứng trước, rồi mới tới món gần giống ở xưởng khác. */
export async function Kin({ id, shop }: { id: string; shop: { id: string; name: string; slug: string } }) {
  const [{ t }, list, own] = await Promise.all([getF(), kinOf(id, 4, shop.id),
    db.query.products.findMany({ where: and(shown(), eq(products.workshopId, shop.id), ne(products.id, id)), orderBy: desc(products.createdAt), limit: 4, with: { images: { orderBy: (i, { asc }) => asc(i.position), limit: 1 }, workshop: { columns: { name: true, province: true } } } })]);
  const why = { materials: t('Gần về chất liệu', 'Similar materials'), technique: t('Gần về cách làm', 'Similar technique'), pattern: t('Gần về hoa văn', 'Similar pattern'), craft: t('Cùng nghề', 'Same craft'), near: t('Làng nghề khác', 'Another craft village') };
  return <>{own.length > 0 && <section><div className="sh"><h2>{t(`Món khác của ${shop.name}`, `More from ${shop.name}`)}</h2><Link href={`/nha-ban/${shop.slug}`}>{t('Vào trang xưởng', 'See the workshop')}</Link></div><div className="pgrid">{own.map((p) => <ProductCard key={p.id} p={p} />)}</div></section>}
    {list.length > 0 && <section><div><h2>{t('Món gần giống', 'Similar pieces')}</h2><p className="small muted">{t('Của các xưởng khác, chọn theo chất liệu, cách làm và hoa văn, không theo lượt bán.', 'From other workshops, chosen by material, technique and pattern, not by sales.')}</p></div><div className="pgrid">{list.map(({ p, why: w }) => <div key={p.id} style={{ position: 'relative' }}><ProductCard p={p} /><span className="small muted">{why[w]}</span></div>)}</div></section>}</>;
}
