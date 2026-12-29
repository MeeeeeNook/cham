import Link from 'next/link';
import { and, asc, eq, gte, isNotNull, isNull, lt, or } from 'drizzle-orm';
import { moveStock } from '@/actions/stock';
import { ActButton } from '@/components/client';
import { Icon } from '@/components/icon';
import { Bar } from '@/components/ui';
import { db, passports, products } from '@/db';
import { pageWorkshop } from '@/lib/auth';
import { getF, meta } from '@/lib/lang';
import { one, type SP } from '@/lib/query';
import { inStock } from '@/lib/stock';
export const generateMetadata = meta('Đối chiếu kho', 'Stock count');
export default async function Page({ params, searchParams }: { params: Promise<{ slug: string }>; searchParams: SP }) {
  const { t, when } = await getF(), { workshop: w } = await pageWorkshop((await params).slug), s = await searchParams, cho = one(s.cho).slice(0, 60), b = `/xuong/${w.slug}`;
  const ms = Number(one(s.luc)), at = new Date(ms > 0 && ms < 8.64e15 ? ms : Date.now());
  const mine = eq(passports.workshopId, w.id), pick = { code: passports.code, serial: passports.serial, place: passports.place, name: products.name };
  const q = (x: ReturnType<typeof and>) => db.select(pick).from(passports).innerJoin(products, eq(products.id, passports.productId)).where(and(mine, x)).orderBy(asc(products.name), asc(passports.serial)).limit(500);
  const [ok, miss, back] = await Promise.all([q(and(inStock, gte(passports.seenAt, at))), q(and(inStock, cho ? eq(passports.place, cho) : undefined, or(isNull(passports.seenAt), lt(passports.seenAt, at)))), q(and(isNotNull(passports.outAt), isNull(passports.ownerId), gte(passports.seenAt, at)))]);
  const list = (x: typeof ok) => <div className="list">{x.map((p) => <Link key={p.code} href={`${b}/ho-chieu/${p.code}`}><span className="grow"><b className="b">{p.name}</b><span className="small muted" style={{ display: 'block' }}>{t(`Số ${p.serial}`, `No. ${p.serial}`)}{p.place ? `, ${p.place}` : ''}</span></span><Icon n="next" s={20} /></Link>)}</div>;
  const codes = (x: typeof ok) => x.map((p) => p.code).slice(0, 300).join(',');
  return <main className="page"><Bar title={t('Đối chiếu kho', 'Stock count')} back={`${b}/kho`} /><div className="stack l"><p>{t(`Kiểm lúc ${when(at)}${cho ? `, ở ${cho}` : ', cả kho'}. Thấy đủ ${ok.length} món.`, `Counted ${when(at)}${cho ? ` at ${cho}` : ''}. ${ok.length} found.`)}</p>
    {!miss.length && !back.length && <p className="msg ok">{t('Khớp hết, không thiếu món nào.', 'Everything matches.')}</p>}
    {miss.length > 0 && <section className="stack"><h2>{t(`Chưa thấy ${miss.length} món`, `${miss.length} not found`)}</h2><p className="muted">{t('Sổ ghi còn trong kho nhưng lần này chưa quét. Tìm lại trước khi ghi thất lạc.', 'Recorded as in stock but not scanned this time. Look again before marking them missing.')}</p>{list(miss)}<div className="acts"><Link className="btn" href={`${b}/kho/quet?viec=kiem`}>{t('Quét tiếp', 'Keep scanning')}</Link><ActButton action={moveStock} hidden={{ w: w.slug, kind: 'out', why: 'lost', codes: codes(miss) }} className="btn bad" sure={t('Các món này sẽ rời kho với lý do thất lạc. Tìm lại được thì nhập lại.', 'These pieces leave the stock as missing. You can store them again if they turn up.')}>{t('Ghi thất lạc', 'Mark as missing')}</ActButton></div></section>}
    {back.length > 0 && <section className="stack"><h2>{t(`${back.length} món đã xuất mà vẫn ở đây`, `${back.length} checked out but still here`)}</h2>{list(back)}<ActButton action={moveStock} hidden={{ w: w.slug, kind: 'in', place: cho, codes: codes(back) }} className="btn full">{t('Nhập lại vào kho', 'Store them again')}</ActButton></section>}</div></main>;
}
