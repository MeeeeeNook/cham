import Link from 'next/link';
import { and, count, desc, eq, ilike, ne, asc } from 'drizzle-orm';
import { Bar, Empty, Pager, statusKind, Thumb } from '@/components/ui';
import { db, products } from '@/db';
import { pageAdmin } from '@/lib/auth';
import { ago, PRODUCT_STATUS } from '@/lib/format';
import { like, one, pageNo, type SP } from '@/lib/query';
export const metadata = { title: 'Duyệt sản phẩm' };
const N = 30;
export default async function Page({ searchParams }: { searchParams: SP }) {
  await pageAdmin();
  const s = await searchParams, q = one(s.q).trim().slice(0, 60), page = pageNo(one(s.trang)), all = one(s.loc) === 'tat-ca' || !!q;
  const [rows, [{ n }]] = await Promise.all([
    db.query.products.findMany({ where: and(all ? ne(products.status, 'draft') : eq(products.status, 'pending'), q ? ilike(products.name, like(q)) : undefined), orderBy: all ? desc(products.updatedAt) : asc(products.submittedAt), limit: N + 1, offset: (page - 1) * N, with: { workshop: true, images: { orderBy: (i, { asc }) => asc(i.position), limit: 1 } } }),
    db.select({ n: count() }).from(products).where(eq(products.status, 'pending'))]);
  return <main className="page"><Bar title="Sản phẩm" /><div className="stack"><form className="row"><input className="in grow" name="q" defaultValue={q} placeholder="Tìm theo tên" aria-label="Tìm sản phẩm" /><button className="btn alt">Tìm</button></form><div className="chips"><Link className="chip" href="?" aria-current={!all ? 'true' : undefined}>Chờ duyệt{n ? ` ${n}` : ''}</Link><Link className="chip" href="?loc=tat-ca" aria-current={all ? 'true' : undefined}>Tất cả</Link></div>
    {rows.length ? <div className="list">{rows.slice(0, N).map((p) => <Link key={p.id} href={`/quan-tri/san-pham/${p.id}`}><Thumb id={p.images[0]?.imageId} craft={p.craft} /><span className="grow"><b className="b">{p.name}</b><span className="small muted" style={{ display: 'block' }}>{p.workshop.name}{p.workshop.demo ? ' (mẫu)' : ''}, {ago(p.submittedAt ?? p.updatedAt)}</span></span><span className={`tag ${statusKind(p.status)}`}>{PRODUCT_STATUS[p.status]}</span></Link>)}</div> : <Empty title={all ? 'Không tìm thấy' : 'Không có sản phẩm chờ duyệt'} text={all ? undefined : 'Cơ sở gửi sản phẩm mới thì bạn có thông báo.'} />}
    <Pager page={page} more={rows.length > N} href={(p) => `?${new URLSearchParams({ ...(all ? { loc: 'tat-ca' } : {}), ...(q ? { q } : {}), trang: String(p) })}`} /></div></main>;
}
