import Link from 'next/link';
import { and, asc, count, desc, eq, inArray, isNotNull, sql } from 'drizzle-orm';
import { Sort } from '@/components/site-nav';
import { Crumbs, Empty, Pager, ProductCard } from '@/components/ui';
import { db, products, villages, workshops } from '@/db';
import { isCraft } from '@/lib/format';
import { getF, meta } from '@/lib/lang';
import { match, one, pageNo, type SP } from '@/lib/query';
import { shown } from '@/lib/shop';
import { catalogThumbnailIds } from '@/lib/catalog-thumbnails';
import { catalogNfcFlags, catalogNfcProductIds } from '@/lib/catalog-nfc';
export const generateMetadata = meta('Sản phẩm', 'Products');
const N = 24;
export default async function Page({ searchParams }: { searchParams: SP }) {
  const { t, craftName, num } = await getF(), s = await searchParams, page = pageNo(one(s.trang));
  const nghe = isCraft(one(s.nghe)) ? one(s.nghe) : '', nha = one(s.nha), lang = one(s.lang_nghe), rawNfc = one(s.nfc), nfc = rawNfc==='1'||rawNfc==='demo'?rawNfc:'', sort = one(s.xep);
  const vatlieu = one(s.vat_lieu).normalize('NFC').trim().slice(0, 80), duration = one(s.thoi_gian), days = ['1-7', '8-30', '31+'].includes(duration) ? duration : '';
  const materialFilter = vatlieu ? match(vatlieu, [products.materials, products.materialsEn]) : undefined;
  const durationFilter = days === '1-7' ? sql`${products.makingDays} between 1 and 7` : days === '8-30' ? sql`${products.makingDays} between 8 and 30` : days === '31+' ? sql`${products.makingDays} >= 31` : undefined;
  const withNfc = nfc ? catalogNfcProductIds(nfc==='demo'?'virtual':'physical') : undefined;
  const F = { nghe: nghe ? eq(products.craft, nghe) : undefined, nha: nha ? inArray(products.workshopId, db.select({ id: workshops.id }).from(workshops).where(eq(workshops.slug, nha))) : undefined, lang: lang ? inArray(products.workshopId, db.select({ id: workshops.id }).from(workshops).innerJoin(villages, eq(villages.id, workshops.villageId)).where(eq(villages.slug, lang))) : undefined, nfc: withNfc ? inArray(products.id, withNfc) : undefined };
  const all = and(shown(), F.nghe, F.nha, F.lang, F.nfc, materialFilter, durationFilter);
  const order = sort === 'ten' ? [asc(products.name)] : sort === 'cong' ? [desc(sql`coalesce(${products.makingDays}, 0)`)] : [desc(products.createdAt)];
  const [rows, [{ n }], ks, ws, vs] = await Promise.all([
    db.query.products.findMany({ where: all, orderBy: order, limit: N, offset: (page - 1) * N, with: { images: { orderBy: (i, { asc }) => asc(i.position), limit: 1 }, workshop: { columns: { name: true, province: true, demo: true } } } }),
    db.select({ n: count() }).from(products).where(all),
    db.select({ k: products.craft, n: count() }).from(products).where(and(shown(), F.nha, F.lang, F.nfc, materialFilter, durationFilter)).groupBy(products.craft).orderBy(desc(count())),
    db.select({ k: workshops.slug, name: workshops.name, n: count() }).from(products).innerJoin(workshops, eq(workshops.id, products.workshopId)).where(and(shown(), F.nghe, F.lang, F.nfc, materialFilter, durationFilter)).groupBy(workshops.slug, workshops.name).orderBy(desc(count())).limit(12),
    db.select({ k: villages.slug, name: villages.name, n: count() }).from(products).innerJoin(workshops, eq(workshops.id, products.workshopId)).innerJoin(villages, eq(villages.id, workshops.villageId)).where(and(shown(), F.nghe, F.nha, F.nfc, materialFilter, durationFilter, isNotNull(workshops.villageId))).groupBy(villages.slug, villages.name).orderBy(desc(count())).limit(12),
  ]);
  const [tagFlags,thumbs]=await Promise.all([catalogNfcFlags(rows.map(p=>p.id)),catalogThumbnailIds(rows.map(p=>p.id))]);
  const cur: Record<string, string> = { ...(nghe && { nghe }), ...(nha && { nha }), ...(lang && { lang_nghe: lang }), ...(nfc && { nfc }), ...(sort && { xep: sort }), ...(vatlieu && { vat_lieu: vatlieu }), ...(days && { thoi_gian: days }) };
  const to = (k: string, v: string) => { const q = new URLSearchParams(cur); if (!v || cur[k] === v) q.delete(k); else q.set(k, v); return `/san-pham${q.size ? `?${q}` : ''}`; };
  const Grp = ({ label, k, now, items }: { label: string; k: string; now: string; items: [string, string, number][] }) => items.length ? <div className="grp"><b>{label}</b>{items.map(([v, x, m]) => <Link key={v} href={to(k, v)} scroll={false} aria-current={now === v ? 'true' : undefined}>{x}<span>{m}</span></Link>)}</div> : null;
  const on = [nghe, nha, lang, nfc, vatlieu, days].filter(Boolean).length;
  return <main className="wrap"><Crumbs items={[[t('Trang chủ', 'Home'), '/'], nghe ? [t('Sản phẩm', 'Products'), '/san-pham'] : [t('Sản phẩm', 'Products')], ...(nghe ? [[craftName(nghe)] as [string]] : [])]} /><div className="head" style={{ paddingTop: 4 }}><h1>{nghe ? craftName(nghe) : t('Sản phẩm', 'Products')}</h1><p>{t('Món nào cũng có trang riêng kể ai làm, làm thế nào và nguồn gốc từ đâu. Muốn mua, bạn hỏi thẳng xưởng.', 'Every piece has its own page on who made it, how, and where it comes from. To buy, ask the workshop directly.')}</p></div>
    <div className="shopl"><details className="fil"><summary>{t('Lọc', 'Filter')}{on > 0 && ` (${on})`}</summary><div><Grp label={t('Nghề', 'Craft')} k="nghe" now={nghe} items={ks.map((x) => [x.k, craftName(x.k), x.n])} /><Grp label={t('Nhà bán', 'Workshop')} k="nha" now={nha} items={ws.map((x) => [x.k, x.name, x.n])} /><Grp label={t('Làng nghề', 'Village')} k="lang_nghe" now={lang} items={vs.map((x) => [x.k, x.name, x.n])} /><form action="/san-pham" className="grp">{Object.entries(cur).filter(([key]) => key !== 'vat_lieu').map(([key, value]) => <input key={key} type="hidden" name={key} value={value} />)}<label htmlFor="material"><b>{t('Chất liệu', 'Material')}</b></label><input className="in" id="material" name="vat_lieu" type="search" defaultValue={vatlieu} maxLength={80} placeholder={t('VD: đất sét, lụa', 'E.g. clay, silk')} /><button className="btn alt" type="submit">{t('Áp dụng', 'Apply')}</button></form><div className="grp"><b>{t('Thời gian làm', 'Making time')}</b>{([['1-7', t('1–7 ngày', '1–7 days')], ['8-30', t('8–30 ngày', '8–30 days')], ['31+', t('Từ 31 ngày', '31 days or more')]]).map(([value, label]) => <Link key={value} href={to('thoi_gian', value)} scroll={false} aria-current={days === value ? 'true' : undefined}>{label}</Link>)}</div><div className="grp"><b>{t('Tem', 'Tag')}</b><Link href={to('nfc', '1')} scroll={false} aria-current={nfc==='1' ? 'true' : undefined}>{t('Hồ sơ NFC vật lý đang bật', 'Enabled physical NFC record')}</Link><Link href={to('nfc','demo')} scroll={false} aria-current={nfc==='demo'?'true':undefined}>{t('NFC mô phỏng', 'Simulated NFC')}</Link><span className="small muted">{t('Theo hồ sơ đăng ký, không xác nhận chip thật.', 'Based on registered records, not hardware verification.')}</span></div>{on > 0 && <Link className="link small" style={{ display: 'inline-block', padding: '12px 0' }} href="/san-pham">{t('Bỏ hết bộ lọc', 'Clear filters')}</Link>}</div></details>
      <div className="stack" style={{ gap: 18, alignContent: 'start' }}><div className="bar2"><span>{t(`${num(n)} món`, `${num(n)} piece${n === 1 ? '' : 's'}`)}</span><Sort name="xep" value={sort} label={t('Sắp xếp', 'Sort')} options={[['', t('Mới nhất', 'Newest')], ['cong', t('Làm lâu nhất', 'Longest to make')], ['ten', t('Theo tên', 'By name')]]} /></div>
        {rows.length ? <div className="pgrid">{rows.map((p) => {const f=tagFlags.get(p.id);const key=`${p.id}/${p.images[0]?.imageId}`;return <ProductCard key={p.id} p={p} thumbnail={thumbs.has(key)?key:undefined} tagLabel={[f?.physical?t('Hồ sơ NFC vật lý','Physical NFC record'):'',f?.virtual?t('NFC mô phỏng','Simulated NFC'):''].filter(Boolean).join(' · ')} />;})}</div> : <Empty title={t('Chưa có món nào khớp', 'Nothing matches')} text={t('Bỏ bớt bộ lọc rồi xem lại nhé.', 'Try removing a filter.')}><Link className="btn alt" href="/san-pham">{t('Xem tất cả', 'See all')}</Link></Empty>}
        <Pager page={page} more={page * N < n} href={(p) => { const q = new URLSearchParams(cur); q.set('trang', String(p)); return `?${q}`; }} /></div></div></main>;
}
