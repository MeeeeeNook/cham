import { getF, metaT } from '@/lib/lang';
import Link from 'next/link';
import { and, count, desc, eq, ilike, inArray } from 'drizzle-orm';
import { Icon } from '@/components/icon';
import { Bar, Empty, statusKind, Thumb } from '@/components/ui';
import { db, passports, products } from '@/db';
import { pageWorkshop } from '@/lib/auth';
import { PRODUCT_STATUS } from '@/lib/format';
import { like, one, type SP } from '@/lib/query';
export const generateMetadata = metaT('Sản phẩm');
export default async function Page({ params, searchParams }: { params: Promise<{ slug: string }>; searchParams: SP }) {
  const { T, day } = await getF();
  const { workshop: w } = await pageWorkshop((await params).slug), b = `/xuong/${w.slug}`, s = await searchParams, q = one(s.q).trim().slice(0, 80), st = one(s.loc) as keyof typeof PRODUCT_STATUS;
  const all = await db.select({ s: products.status, n: count() }).from(products).where(eq(products.workshopId, w.id)).groupBy(products.status), total = all.reduce((a, x) => a + x.n, 0);
  const ps = await db.query.products.findMany({ where: and(eq(products.workshopId, w.id), q ? ilike(products.name, like(q)) : undefined, st in PRODUCT_STATUS ? eq(products.status, st) : undefined), orderBy: desc(products.updatedAt), limit: 300, with: { artisan: { columns: { name: true } }, images: { orderBy: (i, { asc }) => asc(i.position), limit: 1 } } });
  const n = new Map(ps.length ? (await db.select({ id: passports.productId, n: count() }).from(passports).where(and(eq(passports.workshopId, w.id), inArray(passports.productId, ps.map((p) => p.id)))).groupBy(passports.productId)).map((r) => [r.id, r.n]) : []);
  const to = (loc: string) => '?' + new URLSearchParams(Object.entries({ q, loc }).filter(([, v]) => v));
  return <main className="page wide"><Bar title={T("Sản phẩm")}><Link className="btn sm" href={`${b}/san-pham/moi`}><Icon n="plus" s={20} />{T("Thêm")}</Link></Bar>
    {total ? <div className="stack"><div className="tools"><form role="search"><input className="in" type="search" name="q" defaultValue={q} placeholder={T("Tìm theo tên")} aria-label={T("Tìm sản phẩm")} />{st && <input type="hidden" name="loc" value={st} />}</form><div className="chips"><Link className="chip" href={to('')} aria-current={!st ? 'true' : undefined}>{T("Tất cả {0}", total)}</Link>{all.map((x) => <Link key={x.s} className="chip" href={to(x.s)} aria-current={x.s === st ? 'true' : undefined}>{T(PRODUCT_STATUS[x.s])} {x.n}</Link>)}</div></div>
      {ps.length ? <div className="panel flat"><div className="tb" style={{ '--c': 'minmax(0,1fr) 170px 120px 120px 80px 110px' } as React.CSSProperties}><div className="th"><span>{T("Tên")}</span><span>{T("Người làm")}</span><span>{T("Công đoạn")}</span><span>{T("Trạng thái")}</span><span className="r">{T("Tem")}</span><span className="r">{T("Sửa lần cuối")}</span></div>{ps.map((p) => <Link key={p.id} href={`${b}/san-pham/${p.id}`}><span className="row"><Thumb id={p.images[0]?.imageId} craft={p.craft} /><b className="b">{p.name}</b></span><span className="dt">{p.artisan?.name ?? T("Không ghi")}</span><span className="dt">{p.steps.length ? T("{0} bước", p.steps.length) : T("Chưa có")}</span><span><span className={`tag ${statusKind(p.status)}`}>{T(PRODUCT_STATUS[p.status])}</span></span><span className="r num" data-l="tem">{n.get(p.id) ?? 0}</span><span className="r dt muted">{day(p.updatedAt)}</span></Link>)}</div></div> : <Empty title={T("Không có món nào khớp")} />}</div>
      : <Empty title={T("Chưa có sản phẩm")} text={T("Chụp ảnh, nói vài câu về món đồ là đủ để bắt đầu.")} craft={w.craft}><Link className="btn" href={`${b}/san-pham/moi`}>{T("Thêm sản phẩm")}</Link></Empty>}</main>;
}
