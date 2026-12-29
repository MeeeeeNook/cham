import Link from 'next/link';
import { and, count, desc, eq, gte, sql } from 'drizzle-orm';
import { Icon } from '@/components/icon';
import { Bar, Empty, Thumb } from '@/components/ui';
import { db, passports, products, stockMoves } from '@/db';
import { pageWorkshop } from '@/lib/auth';
import { getF, meta } from '@/lib/lang';
import { one, type SP } from '@/lib/query';
import { daysAgo } from '@/lib/stats';
import { inStock, places, WHY } from '@/lib/stock';
export const generateMetadata = meta('Kho hàng', 'Stock');
export default async function Page({ params, searchParams }: { params: Promise<{ slug: string }>; searchParams: SP }) {
  const { t, num, ago, lang } = await getF(), i = lang === 'en' ? 1 : 0;
  const { workshop: w } = await pageWorkshop((await params).slug), b = `/xuong/${w.slug}/kho`, cho = one((await searchParams).cho).slice(0, 60);
  const here = cho ? sql`${inStock} and ${passports.place} = ${cho}` : inStock;
  const [rows, spots, [out], feed] = await Promise.all([
    db.select({ id: products.id, name: products.name, craft: products.craft, img: sql<string | null>`(select i.image_id from cham.product_images i where i.product_id = ${products.id} order by i.position limit 1)`, n: sql<number>`count(*) filter (where ${here})::int`, all: count() }).from(passports).innerJoin(products, eq(products.id, passports.productId)).where(eq(passports.workshopId, w.id)).groupBy(products.id).orderBy(sql`5 desc`, products.name),
    places(w.id),
    db.select({ n: count() }).from(stockMoves).where(and(eq(stockMoves.workshopId, w.id), eq(stockMoves.kind, 'out'), gte(stockMoves.createdAt, daysAgo(30)))),
    db.select({ id: stockMoves.id, kind: stockMoves.kind, why: stockMoves.why, place: stockMoves.place, at: stockMoves.createdAt, code: passports.code, serial: passports.serial, name: products.name }).from(stockMoves).innerJoin(passports, eq(passports.id, stockMoves.passportId)).innerJoin(products, eq(products.id, passports.productId)).where(eq(stockMoves.workshopId, w.id)).orderBy(desc(stockMoves.id)).limit(12)]);
  const list = rows.filter((r) => !cho || r.n), total = rows.reduce((a, r) => a + r.n, 0);
  return <main className="page wide"><Bar title={t('Kho hàng', 'Stock')} />{!rows.length ? <Empty title={t('Kho đang trống', 'Nothing in stock yet')} text={t('Mỗi món dán tem là một dòng trong kho. In tem xong, món đó tự vào kho.', 'Every tagged piece is one line here. Print tags and the pieces appear by themselves.')}><Link className="btn" href={`/xuong/${w.slug}/ho-chieu/cap`}>{t('In tem QR', 'Print QR tags')}</Link></Empty> : <div className="stack l">
    <div className="stock"><p><b>{num(total)}</b> {cho ? t(`món ở ${cho}`, `at ${cho}`) : t('món đang có', 'in stock')}</p><p className="muted">{t(`30 ngày qua xuất ${num(out.n)} món.`, `${num(out.n)} left in the last 30 days.`)}</p><div className="do3"><Link href={`${b}/quet?viec=nhap`}><Icon n="in" s={26} />{t('Nhập', 'Store')}</Link><Link href={`${b}/quet?viec=xuat`}><Icon n="out" s={26} />{t('Xuất', 'Check out')}</Link><Link href={`${b}/quet?viec=kiem`}><Icon n="tally" s={26} />{t('Kiểm kho', 'Count')}</Link></div></div>
    {spots.length > 0 && <nav className="chips" aria-label={t('Chỗ để', 'Places')}><Link className="chip" href={b} aria-current={!cho || undefined}>{t('Mọi chỗ', 'Everywhere')}</Link>{spots.filter((x) => x.n || x.place === cho).map((x) => <Link key={x.place} className="chip" href={`?cho=${encodeURIComponent(x.place)}`} aria-current={x.place === cho || undefined}>{x.place}<i>{x.n}</i></Link>)}</nav>}
    <div className="list">{list.map((r) => <Link key={r.id} href={`${b}/${r.id}${cho ? `?cho=${encodeURIComponent(cho)}` : ''}`}><Thumb id={r.img} craft={r.craft} /><span className="grow"><b className="b">{r.name}</b><span className="small muted" style={{ display: 'block' }}>{t(`trên ${num(r.all)} chiếc đã làm`, `of ${num(r.all)} made`)}</span></span><b className={`qty ${r.n ? '' : 'z'}`}>{num(r.n)}</b></Link>)}</div>
    {feed.length > 0 && <section className="stack"><h2>{t('Vừa ra vào', 'Recent moves')}</h2><div className="list">{feed.map((f) => <Link key={f.id} href={`/xuong/${w.slug}/ho-chieu/${f.code}`}><span style={{ color: 'var(--cham)' }}><Icon n={f.kind} /></span><span className="grow"><b className="b">{t(`${f.name}, số ${f.serial}`, `${f.name}, no. ${f.serial}`)}</b><span className="small muted" style={{ display: 'block' }}>{f.kind === 'out' ? WHY[f.why]?.[i] ?? '' : f.place ? t(`Cất ở ${f.place}`, `Kept at ${f.place}`) : t('Nhập kho', 'Stored')}, {ago(f.at)}</span></span></Link>)}</div></section>}
  </div>}</main>;
}
