import Link from 'next/link';
import { and, asc, desc, eq, ilike, inArray, or, sql } from 'drizzle-orm';
import { Icon } from '@/components/icon';
import { Bar, Empty, Pager, ProductCard } from '@/components/ui';
import { db, products, workshops } from '@/db';
import { isCraft } from '@/lib/format';
import { like, live, one, pageNo, type SP } from '@/lib/query';
import { getF, meta } from '@/lib/lang';

export const generateMetadata = meta('Chợ', 'Market');
const N = 24;
export default async function Page({ searchParams }: { searchParams: SP }) {
  const { t, crafts } = await getF();
  const s = await searchParams, q = one(s.q).trim().slice(0, 80), nghe = one(s.nghe), xep = one(s.xep), page = pageNo(one(s.trang));
  const url = (o: Record<string, string>) => '/tim?' + new URLSearchParams(Object.entries({ q, nghe, xep, ...o }).filter(([, v]) => v)).toString();
  const rows = await db.query.products.findMany({
    where: and(eq(products.status, 'active'), inArray(products.workshopId, live()), isCraft(nghe) ? eq(products.craft, nghe) : undefined,
      q ? or(ilike(products.name, like(q)), ilike(products.nameEn, like(q)), ilike(products.materialsEn, like(q)), ilike(products.materials, like(q)), ilike(products.summary, like(q)), inArray(products.workshopId, db.select({ id: workshops.id }).from(workshops).where(ilike(workshops.name, like(q))))) : undefined),
    orderBy: xep === 're' ? [sql`${products.price} asc nulls last`, asc(products.id)] : xep === 'dat' ? [sql`${products.price} desc nulls last`, asc(products.id)] : [desc(products.createdAt), asc(products.id)],
    limit: N + 1, offset: (page - 1) * N, with: { images: { orderBy: (i, { asc }) => asc(i.position), limit: 1 }, workshop: true },
  });
  const items = rows.slice(0, N);
  return (
    <main className="page wide"><Bar title={t('Chợ', 'Market')}><Link className="ic" href="/yeu-thich" aria-label={t('Đã lưu', 'Saved')}><Icon n="heart" /></Link><Link className="ic" href="/gio" aria-label={t('Giỏ hàng', 'Cart')}><Icon n="cart" /></Link></Bar>
      <div className="stack">
        <form action="/tim" role="search" className="inwrap"><input className="in" type="search" name="q" defaultValue={q} placeholder={t('Tìm bình gốm, khăn lụa, tên cơ sở', 'Search vases, silk scarves, workshops')} aria-label={t('Tìm sản phẩm', 'Search products')} enterKeyHint="search" style={{ paddingRight: 52 }} />{nghe && <input type="hidden" name="nghe" value={nghe} />}<button className="ic" aria-label={t('Tìm', 'Search')}><Icon n="search" s={22} /></button></form>
        <div className="chips"><Link className="chip" href={url({ nghe: '', trang: '' })} aria-current={!nghe ? 'true' : undefined}>{t('Tất cả', 'All')}</Link>{Object.entries(crafts).map(([k, v]) => <Link key={k} className="chip" aria-current={k === nghe ? 'true' : undefined} href={url({ nghe: k, trang: '' })}>{v}</Link>)}</div>
        <div className="row small" style={{ gap: 16, minHeight: 40 }}><span className="muted">{t('Xếp theo', 'Sort by')}</span>{[['', t('Mới nhất', 'Newest')], ['re', t('Giá thấp', 'Low price')], ['dat', t('Giá cao', 'High price')]].map(([k, v]) => <Link key={k} href={url({ xep: k, trang: '' })} className={xep === k ? 'b' : 'link'}>{v}</Link>)}</div>
        {items.length ? <div className="grid">{items.map((p) => <ProductCard key={p.id} p={p} />)}</div> : <Empty title={t('Chưa có món nào khớp', 'No matches yet')} text={q ? t(`Không tìm thấy “${q}”. Thử từ khác ngắn hơn.`, `Nothing found for “${q}”. Try a shorter word.`) : t('Nghề này chưa có sản phẩm trên CHẠM.', 'No products for this craft on CHẠM yet.')} />}
        <Pager page={page} more={rows.length > N} href={(p) => url({ trang: String(p) })} />
      </div>
    </main>
  );
}
