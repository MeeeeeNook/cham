import Link from 'next/link';
import { and, asc, desc, eq, exists, ilike, inArray, or, sql } from 'drizzle-orm';
import { Icon } from '@/components/icon';
import { Bar, Empty, Pager, ProductCard } from '@/components/ui';
import { db, products, workshops } from '@/db';
import { CRAFTS, isCraft } from '@/lib/format';
import { like, live, one, pageNo, type SP } from '@/lib/query';

export const metadata = { title: 'Chợ' };
const N = 24;
export default async function Page({ searchParams }: { searchParams: SP }) {
  const s = await searchParams, q = one(s.q).trim().slice(0, 80), nghe = one(s.nghe), xep = one(s.xep), page = pageNo(one(s.trang));
  const url = (o: Record<string, string>) => '/tim?' + new URLSearchParams(Object.entries({ q, nghe, xep, ...o }).filter(([, v]) => v)).toString();
  const rows = await db.query.products.findMany({
    where: and(eq(products.status, 'active'), inArray(products.workshopId, live()), isCraft(nghe) ? eq(products.craft, nghe) : undefined,
      q ? or(ilike(products.name, like(q)), ilike(products.materials, like(q)), ilike(products.summary, like(q)), exists(db.select({ x: sql`1` }).from(workshops).where(and(eq(workshops.id, products.workshopId), ilike(workshops.name, like(q)))))) : undefined),
    orderBy: xep === 're' ? [sql`${products.price} asc nulls last`, asc(products.id)] : xep === 'dat' ? [sql`${products.price} desc nulls last`, asc(products.id)] : [desc(products.createdAt), asc(products.id)],
    limit: N + 1, offset: (page - 1) * N, with: { images: { orderBy: (i, { asc }) => asc(i.position), limit: 1 }, workshop: true },
  });
  const items = rows.slice(0, N);
  return (
    <main className="page wide"><Bar title="Chợ"><Link className="ic" href="/yeu-thich" aria-label="Đã lưu"><Icon n="heart" /></Link><Link className="ic" href="/gio" aria-label="Giỏ hàng"><Icon n="cart" /></Link></Bar>
      <div className="stack">
        <form action="/tim" role="search" className="inwrap"><input className="in" type="search" name="q" defaultValue={q} placeholder="Tìm bình gốm, khăn lụa, tên cơ sở" aria-label="Tìm sản phẩm" enterKeyHint="search" style={{ paddingRight: 52 }} />{nghe && <input type="hidden" name="nghe" value={nghe} />}<button className="ic" aria-label="Tìm"><Icon n="search" s={22} /></button></form>
        <div className="chips"><Link className="chip" href={url({ nghe: '', trang: '' })} aria-current={!nghe ? 'true' : undefined}>Tất cả</Link>{Object.entries(CRAFTS).map(([k, v]) => <Link key={k} className="chip" aria-current={k === nghe ? 'true' : undefined} href={url({ nghe: k, trang: '' })}>{v}</Link>)}</div>
        <div className="row small" style={{ gap: 16, minHeight: 40 }}><span className="muted">Xếp theo</span>{[['', 'Mới nhất'], ['re', 'Giá thấp'], ['dat', 'Giá cao']].map(([k, v]) => <Link key={k} href={url({ xep: k, trang: '' })} className={xep === k ? 'b' : 'link'}>{v}</Link>)}</div>
        {items.length ? <div className="grid">{items.map((p) => <ProductCard key={p.id} p={p} />)}</div> : <Empty title="Chưa có món nào khớp" text={q ? `Không tìm thấy “${q}”. Thử từ khác ngắn hơn.` : 'Nghề này chưa có sản phẩm trên CHẠM.'} />}
        <Pager page={page} more={rows.length > N} href={(p) => url({ trang: String(p) })} />
      </div>
    </main>
  );
}
