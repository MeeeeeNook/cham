import { getF, metaT } from '@/lib/lang';
import Link from 'next/link';
import { and, count, desc, eq, gte, inArray, lt, ne, sql } from 'drizzle-orm';
import { Icon } from '@/components/icon';
import { Hub } from '@/components/hub';
import { Fresh } from '@/components/portal';
import { ScanChart } from '@/components/scan-chart';
import { Bar, Empty, statusKind, Thumb } from '@/components/ui';
import { artisans, batches, db, nfcTags, passports, products, scans } from '@/db';
import { pageWorkshop } from '@/lib/auth';
import { cityName, PRODUCT_STATUS } from '@/lib/format';
import { planOf } from '@/lib/passport';
import { inStock } from '@/lib/stock';
import { one, type SP } from '@/lib/query';
import { daysAgo, scansByDay } from '@/lib/stats';
export const generateMetadata = metaT('Tổng quan');
export default async function Page({ params, searchParams }: { params: Promise<{ slug: string }>; searchParams: SP }) {
  const { T, t, num, ago } = await getF();
  const { workshop: w } = await pageWorkshop((await params).slug), b = `/xuong/${w.slug}`, q = one((await searchParams).ngay), D = q === '7' ? 7 : q === '90' ? 90 : 30;
  const mine = eq(scans.workshopId, w.id), wh = and(mine, gte(scans.createdAt, daysAgo(D)));
  const [[bt], [ar], [sent], [live], plan, days, [now], [old], [pp], cities, feed, ps, per, sc] = await Promise.all([
    db.select({ n: count() }).from(batches).where(eq(batches.workshopId, w.id)),
    db.select({ n: count() }).from(artisans).where(eq(artisans.workshopId, w.id)),
    db.select({ n: count() }).from(products).where(and(eq(products.workshopId, w.id), ne(products.status, 'draft'))),
    db.select({ n: count() }).from(products).where(and(eq(products.workshopId, w.id), inArray(products.status, ['active', 'archived']))),
    planOf(w.id), scansByDay(D, mine),
    db.select({ n: count(), p: sql<number>`count(distinct ${scans.visitor})::int` }).from(scans).where(wh),
    db.select({ n: count() }).from(scans).where(and(mine, gte(scans.createdAt, daysAgo(D * 2)), lt(scans.createdAt, daysAgo(D)))),
    db.select({ n: count(), own: count(passports.ownerId) }).from(passports).where(eq(passports.workshopId, w.id)),
    db.select({ k: sql<string>`coalesce(${scans.city}, 'Không rõ')`, n: count() }).from(scans).where(wh).groupBy(sql`1`).orderBy(desc(count())).limit(6),
    db.select({ id: scans.id, at: scans.createdAt, city: scans.city, via: scans.via, code: passports.code, serial: passports.serial, name: products.name }).from(scans).innerJoin(passports, eq(passports.id, scans.passportId)).innerJoin(products, eq(products.id, passports.productId)).where(mine).orderBy(desc(scans.createdAt)).limit(7),
    db.query.products.findMany({ where: eq(products.workshopId, w.id), orderBy: desc(products.updatedAt), limit: 6, with: { images: { orderBy: (i, { asc }) => asc(i.position), limit: 1 } } }),
    db.select({ id: passports.productId, n: count() }).from(passports).where(eq(passports.workshopId, w.id)).groupBy(passports.productId),
    db.select({ id: passports.productId, n: count() }).from(scans).innerJoin(passports, eq(passports.id, scans.passportId)).where(wh).groupBy(passports.productId),
  ]);
  const [st] = await db.select({ n: count(), bare: sql<number>`count(*) filter (where ${nfcTags.id} is null)::int` }).from(passports).leftJoin(nfcTags, eq(nfcTags.passportId, passports.id)).where(and(eq(passports.workshopId, w.id), inStock));
  const todo: [boolean, string, string | null][] = [[true, T("Gửi hồ sơ xưởng"), null], [w.status === 'approved', T("CHẠM gọi xác minh và duyệt"), null], [!!w.tagline && !!w.aboutEn, T("Viết trang của xưởng"), `${b}/ho-so`], [ar.n > 0, T("Thêm người làm nghề"), `${b}/nghe-nhan/moi`], [sent.n > 0, T("Gửi sản phẩm đầu tiên"), `${b}/san-pham/moi`], [live.n > 0, T("CHẠM duyệt sản phẩm"), null], [bt.n > 0, T("Cấp hộ chiếu, in tem"), `${b}/ho-chieu/cap`]];
  const done = todo.filter(([d]) => d).length, next = todo.find(([d]) => !d), top = Math.max(1, ...cities.map((c) => c.n));
  const nPer = new Map(per.map((x) => [x.id, x.n])), nSc = new Map(sc.map((x) => [x.id, x.n])), diff = old.n ? Math.round(((now.n - old.n) / old.n) * 100) : null;
  return <main className="page wide"><Fresh /><Hub title={w.name} sub={st.n ? t(`Còn ${num(st.n)} món trong kho`, `${num(st.n)} pieces in stock`) : t('Kho đang trống', 'Nothing in stock yet')} right={<Link className="ic" href="/thong-bao" aria-label={t('Thông báo', 'Notifications')}><Icon n="bell" /></Link>}
      chip={{ href: `${b}/ghi-chip`, t: t('Ghi chip NFC', 'Write NFC chips'), s: !plan.nfc ? t('Có trong gói Pro và Export', 'With the Pro and Export plans') : st.bare ? t(`${num(st.bare)} món chưa có chip`, `${num(st.bare)} without a chip`) : t('Món nào cũng có chip rồi', 'Every piece has one') }}
      tiles={[{ href: `${b}/ho-chieu/cap`, icon: 'qr', t: t('Tem QR', 'QR tags'), s: t('Tạo và in', 'Create, print') }, { href: `${b}/kho`, icon: 'stock', t: t('Kho hàng', 'Stock'), s: t('Nhập, xuất, kiểm', 'In, out, count') }]} /><div className="dt"><Bar title={T("Tổng quan")}><div className="row dt"><Link className="btn alt sm" href={`${b}/san-pham/moi`}>{T("Thêm sản phẩm")}</Link>{live.n > 0 && w.status === 'approved' && <Link className="btn sm" href={`${b}/ho-chieu/cap`}>{T("Cấp hộ chiếu")}</Link>}</div></Bar></div><div className="stack l">
    {w.status === 'pending' && <p className="msg warn"><b>{T("Hồ sơ đang chờ duyệt")}</b>{T("Trong lúc chờ, bạn cứ nhập sản phẩm. Cấp hộ chiếu sẽ mở sau khi duyệt.")}</p>}
    {w.status === 'rejected' && <Link href={`${b}/ho-so`} className="msg err"><b>{T("Hồ sơ cần sửa")}</b>{T("{0} Bấm để sửa và gửi lại.", w.reviewNote)}</Link>}
    {w.status === 'suspended' && <p className="msg err"><b>{T("Xưởng đang bị tạm khóa")}</b>{w.reviewNote}</p>}
    {next && <section className="panel todo"><div className="between"><h2>{T("Các bước để dán tem đầu tiên")}</h2><span className="small muted num">{T("{0} trên {1}", done, todo.length)}</span></div><div className="meter"><i style={{ width: `${(done / todo.length) * 100}%` }} /></div>
      <div className="todo-g">{todo.map(([d, t, h], i) => { const c = <><span className={`tick ${d ? '' : 'off'}`}>{d ? <Icon n="check" s={17} /> : i + 1}</span><span className={`grow ${d ? 'done' : t === next[1] ? 'b' : ''}`}>{t}</span>{!d && h && <Icon n="next" s={20} />}</>; return !d && h ? <Link key={t} href={h}>{c}</Link> : <div key={t}>{c}</div>; })}</div></section>}
    <div className="kpi"><div><span>{T("Lượt quét")}</span><b>{num(now.n)}</b><small>{diff === null ? T("trong {0} ngày", D) : T("{0} {1}% so với {2} ngày trước", diff >= 0 ? T("tăng") : T("giảm"), Math.abs(diff), D)}</small></div><div><span>{T("Người quét")}</span><b>{num(now.p)}</b><small>{T("trong {0} ngày", D)}</small></div><div><span>{T("Hộ chiếu đã cấp")}</span><b>{num(pp.n)}</b><small>{plan.limit < 1e6 ? T("gói còn {0}", num(plan.left)) : T("không giới hạn")}</small></div><div><span>{T("Món đã có chủ")}</span><b>{num(pp.own)}</b><small>{pp.n ? T("{0}% số tem đã cấp", Math.round((pp.own / pp.n) * 100)) : T("chưa có tem nào")}</small></div></div>
    <div className="dash"><section className="panel"><div className="between"><h2>{T("Lượt quét mỗi ngày")}</h2><div className="segx" role="group" aria-label={T("Khoảng thời gian")}>{[7, 30, 90].map((x) => <Link key={x} href={x === 30 ? b : `?ngay=${x}`} scroll={false} aria-current={x === D ? 'true' : undefined}>{T("{0} ngày", x)}</Link>)}</div></div><ScanChart key={D} data={days} /></section>
      <section className="panel"><h2>{T("Khách quét ở đâu")}</h2>{cities.length ? <ul className="hb">{cities.map((c) => <li key={c.k}><span>{T(cityName(c.k))}</span><b className="num">{num(c.n)}</b><i style={{ width: `${(c.n / top) * 100}%` }} /></li>)}</ul> : <p className="muted">{T("Có lượt quét đầu tiên là hiện ở đây.")}</p>}</section></div>
    <div className="dash"><section className="panel"><div className="between"><h2>{T("Sản phẩm")}</h2><Link className="link small" href={`${b}/san-pham`}>{T("Xem tất cả")}</Link></div>
      {ps.length ? <div className="tb" style={{ '--c': 'minmax(0,1fr) 120px 90px 90px' } as React.CSSProperties}><div className="th"><span>{T("Tên")}</span><span>{T("Trạng thái")}</span><span className="r">{T("Tem")}</span><span className="r">{T("Lượt quét")}</span></div>{ps.map((p) => <Link key={p.id} href={`${b}/san-pham/${p.id}`}><span className="row"><Thumb id={p.images[0]?.imageId} craft={p.craft} /><b className="b">{p.name}</b></span><span><span className={`tag ${statusKind(p.status)}`}>{T(PRODUCT_STATUS[p.status])}</span></span><span className="r num" data-l="tem">{num(nPer.get(p.id) ?? 0)}</span><span className="r num" data-l={T("lượt quét")}>{num(nSc.get(p.id) ?? 0)}</span></Link>)}</div> : <Empty title={T("Chưa có sản phẩm")} text={T("Chụp ảnh và kể vài câu về món đồ là bắt đầu được.")}><Link className="btn" href={`${b}/san-pham/moi`}>{T("Thêm sản phẩm")}</Link></Empty>}</section>
      <section className="panel"><h2>{T("Vừa có người quét")}</h2>{feed.length ? <ul className="feed">{feed.map((f) => <li key={f.id}><Link href={`${b}/ho-chieu/${f.code}`}><b className="b">{T("{0}, số {1}", f.name, f.serial)}</b><span className="small muted">{f.city ? T(cityName(f.city)) : T("Không rõ nơi")}, {f.via === 'nfc' ? T("chạm NFC") : T("quét QR")}, {ago(f.at)}</span></Link></li>)}</ul> : <p className="muted">{T("Trang tự cập nhật khi có khách quét tem.")}</p>}</section></div>
  </div></main>;
}
