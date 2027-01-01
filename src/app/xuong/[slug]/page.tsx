import { getF, metaT } from '@/lib/lang';
import Link from 'next/link';
import { and, count, desc, eq, gte, inArray, ne, sql } from 'drizzle-orm';
import { Icon } from '@/components/icon';
import { Hub } from '@/components/hub';
import { Fresh } from '@/components/portal';
import { Bar } from '@/components/ui';
import { artisans, batches, db, nfcTags, passports, products, scans } from '@/db';
import { pageWorkshop } from '@/lib/auth';
import { cityName } from '@/lib/format';
import { inStock } from '@/lib/stock';
import { daysAgo } from '@/lib/stats';
export const generateMetadata = metaT('Tổng quan');
export default async function Page({ params }: { params: Promise<{ slug: string }> }) {
  const { T, t, num, ago } = await getF();
  const { workshop: w } = await pageWorkshop((await params).slug), b = `/xuong/${w.slug}`, D = 30, mine = eq(scans.workshopId, w.id);
  const [[bt], [ar], [sent], [live], [now], [pp], feed, [st]] = await Promise.all([
    db.select({ n: count() }).from(batches).where(eq(batches.workshopId, w.id)),
    db.select({ n: count() }).from(artisans).where(eq(artisans.workshopId, w.id)),
    db.select({ n: count() }).from(products).where(and(eq(products.workshopId, w.id), ne(products.status, 'draft'))),
    db.select({ n: count() }).from(products).where(and(eq(products.workshopId, w.id), inArray(products.status, ['active', 'archived']))),
    db.select({ n: count(), nfc: sql<number>`count(*) filter (where ${scans.via} = 'nfc')::int` }).from(scans).where(and(mine, gte(scans.createdAt, daysAgo(D)))),
    db.select({ n: count(), own: count(passports.ownerId) }).from(passports).where(eq(passports.workshopId, w.id)),
    db.select({ id: scans.id, at: scans.createdAt, city: scans.city, via: scans.via, code: passports.code, serial: passports.serial, name: products.name }).from(scans).innerJoin(passports, eq(passports.id, scans.passportId)).innerJoin(products, eq(products.id, passports.productId)).where(mine).orderBy(desc(scans.createdAt)).limit(6),
    db.select({ n: count(), bare: sql<number>`count(*) filter (where ${nfcTags.id} is null and ${passports.plainAt} is null)::int` }).from(passports).leftJoin(nfcTags, eq(nfcTags.passportId, passports.id)).where(and(eq(passports.workshopId, w.id), inStock)),
  ]);
  const todo: [boolean, string, string | null][] = [[w.status === 'approved', T("CHẠM gọi xác minh và duyệt"), null], [ar.n > 0, T("Thêm người làm nghề"), `${b}/nghe-nhan/moi`], [sent.n > 0, T("Gửi sản phẩm đầu tiên"), `${b}/san-pham/moi`], [live.n > 0, T("CHẠM duyệt sản phẩm"), null], [bt.n > 0, T("Cấp hộ chiếu, in tem"), `${b}/ho-chieu/cap`]];
  const next = todo.find(([d]) => !d);
  return <main className="page wide"><Fresh /><Hub title={w.name} sub={st.n ? t(`Còn ${num(st.n)} món trong kho`, `${num(st.n)} pieces in stock`) : t('Kho đang trống', 'Nothing in stock yet')} right={<Link className="ic" href="/thong-bao" aria-label={t('Thông báo', 'Notifications')}><Icon n="bell" /></Link>}
      chip={{ href: `${b}/ghi-chip`, t: t('Ghi thẻ NFC', 'Write NFC tags'), s: st.bare ? t(`${num(st.bare)} món chưa có thẻ`, `${num(st.bare)} without a tag`) : t('Món nào cũng có thẻ rồi', 'Every piece has one') }}
      tiles={[{ href: `${b}/ho-chieu/cap`, icon: 'qr', t: t('Tem QR', 'QR tags'), s: t('Tạo và in', 'Create, print') }, { href: `${b}/kho`, icon: 'stock', t: t('Kho hàng', 'Stock'), s: t('Nhập, xuất, kiểm', 'In, out, count') }]} /><div className="dt"><Bar title={T("Tổng quan")}><div className="row dt"><Link className="btn alt sm" href={`${b}/san-pham/moi`}>{T("Thêm sản phẩm")}</Link>{live.n > 0 && w.status === 'approved' && <Link className="btn sm" href={`${b}/ho-chieu/cap`}>{T("Cấp hộ chiếu")}</Link>}</div></Bar></div><div className="stack l">
    {w.status === 'pending' && <p className="msg warn"><b>{T("Hồ sơ đang chờ duyệt")}</b>{t('Cứ nhập sản phẩm trước, duyệt xong là in tem được.', 'Add products meanwhile. You can print tags once approved.')}</p>}
    {w.status === 'rejected' && <Link href={`${b}/ho-so`} className="msg err"><b>{T("Hồ sơ cần sửa")}</b>{w.reviewNote}</Link>}
    {w.status === 'suspended' && <p className="msg err"><b>{T("Xưởng đang bị tạm khóa")}</b>{w.reviewNote}</p>}
    {next && <section className="panel todo"><h2>{t('Việc tiếp theo', 'Next step')}</h2><div className="todo-g">{todo.map(([d, x, h], i) => { const c = <><span className={`tick ${d ? '' : 'off'}`}>{d ? <Icon n="check" s={17} /> : i + 1}</span><span className={`grow ${d ? 'done' : x === next[1] ? 'b' : ''}`}>{x}</span>{!d && h && <Icon n="next" s={20} />}</>; return !d && h ? <Link key={x} href={h}>{c}</Link> : <div key={x}>{c}</div>; })}</div></section>}
    {pp.n > 0 && <div className="duo3"><Link href={`${b}/thong-ke`}><span>{T("Lượt quét")}</span><b>{num(now.n)}</b><small>{t(`${num(now.nfc)} NFC, ${num(now.n - now.nfc)} QR`, `${num(now.nfc)} NFC, ${num(now.n - now.nfc)} QR`)}</small></Link><Link href={`${b}/ho-chieu`}><span>{T("Món đã có chủ")}</span><b>{num(pp.own)}</b><small>{t(`trên ${num(pp.n)} món`, `of ${num(pp.n)}`)}</small></Link></div>}
    {feed.length > 0 && <section className="panel"><div className="between"><h2>{T("Vừa có người quét")}</h2><Link className="link small" href={`${b}/thong-ke`}>{T("Xem tất cả")}</Link></div><ul className="feed">{feed.map((f) => <li key={f.id}><Link href={`${b}/ho-chieu/${f.code}`}><b className="b">{T("{0}, số {1}", f.name, f.serial)}</b><span className="small muted">{f.via === 'nfc' ? T("chạm NFC") : T("quét QR")}, {ago(f.at)}{f.city ? `, ${T(cityName(f.city))}` : ''}</span></Link></li>)}</ul></section>}
  </div></main>;
}
