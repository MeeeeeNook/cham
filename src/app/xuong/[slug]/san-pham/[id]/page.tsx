import { getF, metaT } from '@/lib/lang';
import Link from 'next/link';
import { notFound } from 'next/navigation';
import { and, count, desc, eq } from 'drizzle-orm';
import { setProduct } from '@/actions/workshop';
import { ActButton, Field, Form, Sheet, Submit } from '@/components/client';
import { Icon } from '@/components/icon';
import { ProductForm } from '@/components/product-form';
import { Bar, statusKind, Thumb } from '@/components/ui';
import { artisans, batches, db, passports, products } from '@/db';
import { pageWorkshop } from '@/lib/auth';
import { PRODUCT_STATUS } from '@/lib/format';
import { one, type SP } from '@/lib/query';
import { isId } from '@/lib/util';
export const generateMetadata = metaT('Sản phẩm');
export default async function Page({ params, searchParams }: { params: Promise<{ slug: string; id: string }>; searchParams: SP }) {
  const { T, day } = await getF();
  const { slug, id } = await params, { workshop: w } = await pageWorkshop(slug), b = `/xuong/${slug}`;
  const p = isId(id) ? await db.query.products.findFirst({ where: and(eq(products.id, id), eq(products.workshopId, w.id)), with: { images: { orderBy: (i, { asc }) => asc(i.position) } } }) : null;
  if (!p) notFound();
  if (one((await searchParams).sua)) return <main className="page wide"><Bar title={T("Sửa sản phẩm")} back={`${b}/san-pham/${id}`} /><div className="stack">{p.status === 'rejected' ? <p className="msg err"><b>{T("CHẠM cần bạn sửa")}</b>{p.reviewNote}</p> : p.status === 'active' ? <p className="msg warn"><b>{T("Sửa xong phải duyệt lại")}</b>{T("Sản phẩm tạm ẩn trong lúc duyệt. Hộ chiếu đã cấp giữ nguyên nội dung cũ.")}</p> : null}<ProductForm w={slug} craft={w.craft} p={p} artisans={await db.select({ id: artisans.id, name: artisans.name }).from(artisans).where(eq(artisans.workshopId, w.id))} /></div></main>;
  const [bs, [{ n }]] = await Promise.all([db.select().from(batches).where(eq(batches.productId, id)).orderBy(desc(batches.createdAt)).limit(20), db.select({ n: count() }).from(passports).where(eq(passports.productId, id))]);
  const both = (vi: string, en: string) => <><dd>{vi}</dd>{en && <dd className="small muted" style={{ fontWeight: 400 }}>{en}</dd>}</>;
  return <main className="page wide"><Bar title={p.name} back={`${b}/san-pham`}>{p.status === 'active' && <Link className="btn sm" href={`${b}/ho-chieu/cap?sp=${id}`}><Icon n="pass" s={19} />{T("Cấp hộ chiếu")}</Link>}</Bar><div className="stack l">
    {p.status === 'pending' && <p className="msg warn"><b>{T("CHẠM đang duyệt")}</b>{T("Chúng tôi đọc nội dung, xem ảnh rồi báo cho bạn. Thường trong một ngày.")}</p>}
    {p.status === 'rejected' && <p className="msg err"><b>{T("Cần sửa rồi gửi lại")}</b>{p.reviewNote}</p>}
    {p.status === 'draft' && <p className="msg info">{T("Bản nháp, chưa ai thấy. Bấm Sửa rồi Gửi duyệt khi đã xong.")}</p>}
    <div className="pdt"><div className="stack"><div className="phs">{p.images.map((x) => <img key={x.imageId} src={`/anh/${x.imageId}`} alt="" loading="lazy" />)}</div>{!p.images.length && <Thumb craft={p.craft} />}<div className="btns"><Link className="btn alt" href={`?sua=1`}>{T("Sửa")}</Link>{p.status === 'active' && w.status === 'approved' && <Link className="btn alt" href={`/san-pham/${p.slug ?? id}`}>{T("Trang khách thấy")}</Link>}</div>
      <div className="btns">{p.status === 'active' ? <ActButton action={setProduct} hidden={{ w: slug, id, to: 'archived' }} className="btn alt" sure={T("Trang sản phẩm đóng lại với khách. Hộ chiếu đã cấp vẫn mở được, và bạn hiện lại lúc nào cũng được.")}>{T("Ẩn khỏi trang khách")}</ActButton> : p.status === 'archived' && <ActButton action={setProduct} hidden={{ w: slug, id, to: 'active' }} className="btn alt">{T("Hiện lại")}</ActButton>}{n === 0 && <Sheet title={T("Xóa sản phẩm?")} trigger={T("Xóa")} className="btn bad"><p>{T("{0} sẽ bị xóa hẳn.", p.name)}</p><ActButton action={setProduct} hidden={{ w: slug, id, to: 'delete' }} className="btn bad">{T("Xóa hẳn")}</ActButton></Sheet>}</div></div>
    <div className="stack l"><section className="card stack"><div className="between"><h2>{p.name}</h2><span className={`tag ${statusKind(p.status)}`}>{T(PRODUCT_STATUS[p.status])}</span></div><dl className="sp" style={{ gridTemplateColumns: '1fr', gap: 0 }}>{([["Mô tả ngắn", p.summary, p.summaryEn], ["Chất liệu", p.materials, p.materialsEn], ["Kỹ thuật", p.technique, p.techniqueEn], ["Kích thước", p.dimensions, p.dimensionsEn]] as const).filter((r) => r[1]).map((r) => <div key={r[0]} style={{ marginBottom: 12 }}><dt className="small">{T(r[0])}</dt>{both(r[1], r[2])}</div>)}</dl><p className="small muted">{T("{0} công đoạn, {1} ảnh, sửa lần cuối {2}", p.steps.length, p.images.length, day(p.updatedAt))}</p>{(p.story || p.steps.length > 0) && <details className="fold" style={{ background: 'var(--bg)' }} open={p.status === 'pending'}><summary>{T("Câu chuyện, công đoạn và phần còn lại")}</summary><div className="stack">{([["Câu chuyện", p.story, p.storyEn], ["Nguồn gốc, xuất xứ", p.origin, p.originEn], ["Hoa văn và ý nghĩa", p.pattern, p.patternEn], ["Dùng thế nào", p.usage, p.usageEn], ["Giữ gìn, sửa chữa", p.care, p.careEn]] as const).filter((r) => r[1]).map((r) => <div key={r[0]}><b className="b">{T(r[0])}</b><p className="pre">{r[1]}</p>{r[2] && <p className="pre small muted">{r[2]}</p>}</div>)}{p.steps.map((s, i) => <div key={i} className="row top">{s.image && <img src={`/anh/${s.image}`} alt="" loading="lazy" style={{ width: 84, height: 84, objectFit: 'cover', borderRadius: 10 }} />}<div className="grow"><b className="b">{T("Bước {0}", i + 1)}: {s.title}</b><p>{s.detail}</p>{p.stepsEn[i]?.title && <p className="small muted">{p.stepsEn[i].title}. {p.stepsEn[i].detail}</p>}</div></div>)}</div></details>}</section>
      <section className="stack"><h2>{n ? T("{0} hộ chiếu đã cấp", n) : T("Chưa cấp hộ chiếu")}</h2>{bs.length > 0 ? <div className="list">{bs.map((x) => <Link key={x.id} href={`${b}/ho-chieu/lo/${x.id}`}><span className="grow"><b className="b">{T("Lô {0}", day(x.createdAt))}</b><span className="small muted" style={{ display: 'block' }}>{T("{0} chiếc{1}", x.quantity, x.note ? `, ${x.note}` : '')}</span></span><Icon n="next" s={20} /></Link>)}</div> : p.status === 'active' && <p className="muted">{T("Bấm Cấp hộ chiếu, chọn số chiếc rồi in tờ tem.")}</p>}</section></div></div>
  </div></main>;
}
