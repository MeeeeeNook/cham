import Link from 'next/link';
import { asc, count, eq } from 'drizzle-orm';
import { Crumbs, Empty } from '@/components/ui';
import { artisans, db, products, villages, workshops } from '@/db';
import { getF, meta } from '@/lib/lang';
import { makerHref } from '@/lib/shop';
export const generateMetadata = meta('Nghệ nhân', 'Makers');
export default async function Page() {
  const { c, craftName, num, t } = await getF();
  const [rows, ns] = await Promise.all([
    db.select({ a: artisans, w: { name: workshops.name, craft: workshops.craft, province: workshops.province }, v: villages.name }).from(artisans).innerJoin(workshops, eq(workshops.id, artisans.workshopId)).leftJoin(villages, eq(villages.id, workshops.villageId)).where(eq(workshops.status, 'approved')).orderBy(asc(workshops.createdAt), asc(artisans.createdAt)).limit(200),
    db.select({ k: products.artisanId, n: count() }).from(products).where(eq(products.status, 'active')).groupBy(products.artisanId)]);
  const by = new Map(ns.map((x) => [x.k, x.n]));
  return <main className="wrap" style={{ paddingBottom: 48 }}><Crumbs items={[[t('Trang chủ', 'Home'), '/'], [t('Nghệ nhân', 'Makers')]]} /><div className="head" style={{ paddingTop: 4 }}><h1>{t('Người làm ra món đồ', 'The people behind the pieces')}</h1><p>{t('Tên họ nằm trong hộ chiếu của từng chiếc. Bấm vào để đọc về họ và xem những món họ làm.', 'Their names are in the passport of every piece. Open one to read about them and see their work.')}</p></div>
    {rows.length ? <div className="agrid">{rows.map(({ a, w, v }) => <Link key={a.id} className="mkc" href={makerHref(a)}><span className="fa">{a.imageId ? <img src={`/anh/${a.imageId}`} alt="" /> : a.name.trim().split(' ').at(-1)![0]}</span><h3>{a.name}</h3><span className="m">{[c(a.title, a.titleEn) || craftName(w.craft), v ?? w.province].join(', ')}</span>{a.bio && <p>{c(a.bio, a.bioEn)}</p>}<span className="m">{w.name}{by.get(a.id) ? t(`, ${num(by.get(a.id)!)} sản phẩm`, `, ${num(by.get(a.id)!)} product${by.get(a.id)! > 1 ? 's' : ''}`) : ''}</span></Link>)}</div> : <Empty title={t('Chưa có nghệ nhân nào', 'No makers yet')} />}</main>;
}
