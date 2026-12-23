import Link from 'next/link';
import { and, count, desc, eq, inArray, ne, asc } from 'drizzle-orm';
import { Bar, Empty, Pager, statusKind, Thumb } from '@/components/ui';
import { db, products, workshops } from '@/db';
import { pageAdmin } from '@/lib/auth';
import { ago, PRODUCT_STATUS } from '@/lib/format';
import { has, match, one, pageNo, type SP } from '@/lib/query';
export const metadata = { title: 'Duyệt sản phẩm' };
const N = 30;
export default async function Page({ searchParams }: { searchParams: SP }) {
  await pageAdmin();
  const s = await searchParams, q = one(s.q).trim().slice(0, 60), page = pageNo(one(s.trang)), all = one(s.loc) === 'tat-ca' || !!q;
  const [rows, [{ n }]] = await Promise.all([
    db.query.products.findMany({ where: and(all ? ne(products.status, 'draft') : eq(products.status, 'pending'), q ? match(q, [products.name, products.nameEn, products.materials], (w) => [inArray(products.workshopId, db.select({ id: workshops.id }).from(workshops).where(has(workshops.name, w)))]) : undefined), orderBy: all ? desc(products.updatedAt) : asc(products.submittedAt), limit: N + 1, offset: (page - 1) * N, with: { workshop: true, images: { orderBy: (i, { asc }) => asc(i.position), limit: 1 } } }),
    db.select({ n: count() }).from(products).where(eq(products.status, 'pending'))]);
  return <main className="page"><Bar title="Sản phẩm" /><div className="stack"><form className="row"><input className="in grow" name="q" defaultValue={q} placeholder="Tên sản phẩm, tên xưởng, chất liệu" aria-label="Tìm sản phẩm" /><button className="btn alt">Tìm</button></form><div className="chips"><Link className="chip" href="?" aria-current={!all ? 'true' : undefined}>Chờ duyệt{n ? ` ${n}` : ''}</Link><Link className="chip" href="?loc=tat-ca" aria-current={all ? 'true' : undefined}>Tất cả</Link></div>
    {rows.length ? <div className="list">{rows.slice(0, N).map((p) => <Link key={p.id} href={`/quan-tri/san-pham/${p.id}`}><Thumb id={p.images[0]?.imageId} craft={p.craft} /><span className="grow"><b className="b">{p.name}</b><span className="small muted" style={{ display: 'block' }}>{p.workshop.name}{p.workshop.demo ? ' (minh họa)' : ''}, {ago(p.submittedAt ?? p.updatedAt)}</span></span><span className={`tag ${statusKind(p.status)}`}>{PRODUCT_STATUS[p.status]}</span></Link>)}</div> : <Empty title={all ? 'Không tìm thấy' : 'Không có sản phẩm chờ duyệt'} text={all ? undefined : 'Xưởng gửi sản phẩm mới thì bạn có thông báo.'} />}
    <Pager page={page} more={rows.length > N} href={(p) => `?${new URLSearchParams({ ...(all ? { loc: 'tat-ca' } : {}), ...(q ? { q } : {}), trang: String(p) })}`} /></div></main>;
}
