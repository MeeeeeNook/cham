import { getF, metaT } from '@/lib/lang';
import Link from 'next/link';
import { redirect } from 'next/navigation';
import { and, count, desc, eq, inArray, sql } from 'drizzle-orm';
import { Icon } from '@/components/icon';
import { Bar, Empty, Pager, Thumb } from '@/components/ui';
import { batches, db, passports } from '@/db';
import { pageWorkshop } from '@/lib/auth';

import { cleanCode, planOf } from '@/lib/passport';
import { one, pageNo, type SP } from '@/lib/query';
export const generateMetadata = metaT('Hộ chiếu');
const N = 30;
export default async function Page({ params, searchParams }: { params: Promise<{ slug: string }>; searchParams: SP }) {
  const { T, num, day } = await getF();
  const { workshop: w } = await pageWorkshop((await params).slug), b = `/xuong/${w.slug}`, s = await searchParams, ma = cleanCode(one(s.ma)).slice(0, 10), page = pageNo(one(s.trang));
  let miss = false;
  if (ma) { const [p] = await db.select({ code: passports.code }).from(passports).where(and(eq(passports.workshopId, w.id), eq(passports.code, ma))); if (p) redirect(`${b}/ho-chieu/${p.code}`); miss = true; }
  const [plan, rows] = await Promise.all([planOf(w.id), db.query.batches.findMany({ where: eq(batches.workshopId, w.id), orderBy: desc(batches.createdAt), limit: N + 1, offset: (page - 1) * N, with: { product: { with: { images: { orderBy: (i, { asc }) => asc(i.position), limit: 1 } } } } })]);
  const ids = rows.map((x) => x.id), per = new Map(ids.length ? (await db.select({ id: passports.batchId, own: count(passports.ownerId), bad: sql<number>`count(*) filter (where ${passports.status} = 'recalled')::int` }).from(passports).where(inArray(passports.batchId, ids)).groupBy(passports.batchId)).map((x) => [x.id, x]) : []);
  return <main className="page wide"><Bar title={T("Hộ chiếu, tem")}><Link className="btn sm" href={`${b}/ho-chieu/cap`}><Icon n="plus" s={20} />{T("Cấp mới")}</Link></Bar><div className="stack">
    <div className="tools"><form className="row"><input className="in grow" name="ma" placeholder={T("Tìm theo mã 10 ký tự")} aria-label={T("Mã hộ chiếu")} autoCapitalize="characters" autoComplete="off" defaultValue={ma} /><button className="btn alt">{T("Tìm")}</button></form><p className="muted">{plan.limit < 1e6 ? T("Gói {0} còn {1} hộ chiếu", plan.name, num(plan.left)) : T("Gói {0}, không giới hạn", plan.name)}</p></div>{miss && <p className="msg warn">{T("Không có hộ chiếu nào của xưởng mang mã {0}.", ma)}</p>}
    {rows.length ? <><div className="panel flat"><div className="tb" style={{ '--c': 'minmax(0,1fr) 120px 90px 110px 110px minmax(0,.6fr)' } as React.CSSProperties}><div className="th"><span>{T("Lô")}</span><span>{T("Ngày cấp")}</span><span className="r">{T("Số chiếc")}</span><span className="r">{T("Đã có chủ")}</span><span className="r">{T("Đã thu hồi")}</span><span>{T("Ghi chú")}</span></div>{rows.slice(0, N).map((x) => <Link key={x.id} href={`${b}/ho-chieu/lo/${x.id}`}><span className="row"><Thumb id={x.product.images[0]?.imageId} craft={x.product.craft} /><b className="b">{x.product.name}</b></span><span className="muted">{day(x.createdAt)}</span><span className="r num" data-l={T("chiếc")}>{x.quantity}</span><span className="r num" data-l={T("có chủ")}>{per.get(x.id)?.own ?? 0}</span><span className="r num dt">{per.get(x.id)?.bad ?? 0}</span><span className="dt muted">{x.note}</span></Link>)}</div></div><Pager page={page} more={rows.length > N} href={(p) => `?trang=${p}`} /></> : <Empty title={T("Chưa cấp hộ chiếu nào")} text={T("Mỗi món đồ có một mã riêng. Cấp xong là in tem được ngay.")} />}
  </div></main>;
}
