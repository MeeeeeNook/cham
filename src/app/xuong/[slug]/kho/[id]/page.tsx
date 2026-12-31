import Link from 'next/link';
import { notFound } from 'next/navigation';
import { and, asc, eq, sql } from 'drizzle-orm';
import { ChipButton } from '@/components/chip-button';
import { Icon } from '@/components/icon';
import { Bar } from '@/components/ui';
import { db, nfcTags, passports, products } from '@/db';
import { pageWorkshop } from '@/lib/auth';
import { getF, meta } from '@/lib/lang';
import { showCode } from '@/lib/passport';
import { one, type SP } from '@/lib/query';
import { whereIs, WHY } from '@/lib/stock';
import { isId } from '@/lib/util';
export const generateMetadata = meta('Kho hàng', 'Stock');
export default async function Page({ params, searchParams }: { params: Promise<{ slug: string; id: string }>; searchParams: SP }) {
  const { t, lang } = await getF(), i = lang === 'en' ? 1 : 0, { slug, id } = await params, { workshop: w } = await pageWorkshop(slug), cho = one((await searchParams).cho).slice(0, 60), b = `/xuong/${slug}`;
  const [p] = isId(id) ? await db.select({ id: products.id, name: products.name }).from(products).where(and(eq(products.id, id), eq(products.workshopId, w.id))) : [];
  if (!p) notFound();
  const all = await db.select({ code: passports.code, serial: passports.serial, status: passports.status, ownerId: passports.ownerId, outAt: passports.outAt, outWhy: passports.outWhy, place: passports.place, uid: sql<string>`coalesce(${nfcTags.uid}, nullif(${passports.plainUid}, ''))` }).from(passports).leftJoin(nfcTags, eq(nfcTags.passportId, passports.id)).where(eq(passports.productId, id)).orderBy(asc(passports.serial)).limit(2000);
  const here = all.filter((x) => whereIs(x) === 'in' && (!cho || x.place === cho)), gone = all.filter((x) => whereIs(x) !== 'in'), bare = here.filter((x) => !x.uid).length;
  const row = (x: (typeof all)[number]) => { const at = whereIs(x); return <Link key={x.code} href={`${b}/ho-chieu/${x.code}`}><span className="grow"><b className="b">{t(`Số ${x.serial}`, `No. ${x.serial}`)}</b><span className="small muted num" style={{ display: 'block' }}>{showCode(x.code)}{at === 'in' && x.place ? `, ${x.place}` : at === 'out' ? `, ${WHY[x.outWhy]?.[i].toLowerCase()}` : ''}</span></span>{x.uid && <span className="tag">NFC</span>}{at === 'owned' && <span className="tag ok">{t('Có chủ', 'Owned')}</span>}{at === 'recalled' && <span className="tag bad">{t('Thu hồi', 'Recalled')}</span>}<Icon n="next" s={20} /></Link>; };
  return <main className="page"><Bar title={p.name} back={`${b}/kho`} /><div className="stack l">
    {bare > 0 && <ChipButton w={slug} product={id} className="btn full">{t(`Ghi thẻ NFC cho ${bare} món`, `Write NFC tags for ${bare} pieces`)}</ChipButton>}
    <section className="stack"><h2>{cho ? t(`${here.length} món ở ${cho}`, `${here.length} at ${cho}`) : t(`${here.length} món trong kho`, `${here.length} in stock`)}</h2>{here.length > 0 && <div className="list">{here.map(row)}</div>}</section>
    {gone.length > 0 && !cho && <section className="stack"><h2>{t(`${gone.length} món đã đi`, `${gone.length} gone`)}</h2><div className="list">{gone.map(row)}</div></section>}</div></main>;
}
