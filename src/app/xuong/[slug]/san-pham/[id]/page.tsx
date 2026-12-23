import Link from 'next/link';
import { notFound } from 'next/navigation';
import { and, count, desc, eq } from 'drizzle-orm';
import { setProduct, setStock } from '@/actions/workshop';
import { ActButton, Field, Form, Sheet, Submit } from '@/components/client';
import { Icon } from '@/components/icon';
import { ProductForm } from '@/components/product-form';
import { Bar, statusKind, Thumb } from '@/components/ui';
import { artisans, batches, db, passports, products } from '@/db';
import { pageWorkshop } from '@/lib/auth';
import { day, money, PRODUCT_STATUS } from '@/lib/format';
import { one, type SP } from '@/lib/query';
import { isId } from '@/lib/util';
export const metadata = { title: 'Sản phẩm' };
export default async function Page({ params, searchParams }: { params: Promise<{ slug: string; id: string }>; searchParams: SP }) {
  const { slug, id } = await params, { workshop: w } = await pageWorkshop(slug), b = `/xuong/${slug}`;
  const p = isId(id) ? await db.query.products.findFirst({ where: and(eq(products.id, id), eq(products.workshopId, w.id)), with: { images: { orderBy: (i, { asc }) => asc(i.position) } } }) : null;
  if (!p) notFound();
  if (one((await searchParams).sua)) return <main className="page"><Bar title="Sửa sản phẩm" back={`${b}/san-pham/${id}`} /><div className="stack">{p.status === 'rejected' ? <p className="msg err"><b>CHẠM cần bạn sửa</b>{p.reviewNote}</p> : p.status === 'active' ? <p className="msg warn"><b>Sửa xong phải duyệt lại</b>Sản phẩm tạm rời chợ trong lúc duyệt. Chỉ đổi giá hoặc số lượng thì dùng nút Giá, số lượng. Hộ chiếu đã cấp giữ nguyên nội dung cũ.</p> : null}<ProductForm w={slug} craft={w.craft} p={p} artisans={await db.select({ id: artisans.id, name: artisans.name }).from(artisans).where(eq(artisans.workshopId, w.id))} /></div></main>;
  const [bs, [{ n }]] = await Promise.all([db.select().from(batches).where(eq(batches.productId, id)).orderBy(desc(batches.createdAt)).limit(20), db.select({ n: count() }).from(passports).where(eq(passports.productId, id))]);
  return <main className="page"><Bar title="Sản phẩm" back={`${b}/san-pham`} /><div className="stack l">
    <div className="card row top"><Thumb id={p.images[0]?.imageId} craft={p.craft} /><div className="grow stack s"><h2>{p.name}</h2><span className={`tag ${statusKind(p.status)}`} style={{ justifySelf: 'start' }}>{PRODUCT_STATUS[p.status]}</span><p className="num">{p.forSale && p.price != null ? `${money(p.price)}, còn ${p.stock}` : 'Không bán trên CHẠM'}</p></div></div>
    {p.status === 'pending' && <p className="msg warn"><b>CHẠM đang duyệt</b>Chúng tôi kiểm tra nội dung và làm bản tiếng Anh, rồi báo cho bạn.</p>}
    {p.status === 'rejected' && <p className="msg err"><b>Cần sửa rồi gửi lại</b>{p.reviewNote}</p>}
    {p.status === 'draft' && <p className="msg info">Bản nháp, chưa ai thấy. Bấm Sửa rồi Gửi duyệt khi đã xong.</p>}
    <div className="stack">{p.status === 'active' && <Link className="btn" href={`${b}/ho-chieu/cap?sp=${id}`}><Icon n="pass" s={22} />Cấp hộ chiếu</Link>}<div className="btns"><Link className="btn alt" href={`?sua=1`}>Sửa</Link>{p.forSale && <Sheet title="Giá và số lượng" trigger="Giá, số lượng" className="btn alt"><Form action={setStock} hidden={{ w: slug, id }}><Field label="Giá (đồng)" name="price" inputMode="numeric" defaultValue={p.price ?? ''} /><Field label="Số lượng còn" name="stock" inputMode="numeric" defaultValue={p.stock} /><Submit>Lưu</Submit></Form></Sheet>}{p.status === 'active' && w.status === 'approved' && <Link className="btn alt" href={`/san-pham/${id}`}>Xem</Link>}</div></div>
    <section className="stack"><h2>{n ? `${n} hộ chiếu đã cấp` : 'Chưa cấp hộ chiếu'}</h2>{bs.length > 0 && <div className="list">{bs.map((x) => <Link key={x.id} href={`${b}/ho-chieu/lo/${x.id}`}><span className="grow"><b className="b">Lô {day(x.createdAt)}</b><span className="small muted" style={{ display: 'block' }}>{x.quantity} chiếc{x.note ? `, ${x.note}` : ''}</span></span><Icon n="next" s={20} /></Link>)}</div>}</section>
    <div className="btns">{p.status === 'active' ? <ActButton action={setProduct} hidden={{ w: slug, id, to: 'archived' }} className="btn alt">Ẩn khỏi chợ</ActButton> : p.status === 'archived' && <ActButton action={setProduct} hidden={{ w: slug, id, to: 'active' }} className="btn alt">Đăng lên chợ</ActButton>}{n === 0 && <Sheet title="Xóa sản phẩm?" trigger="Xóa" className="btn bad"><p>{p.name} sẽ bị xóa hẳn.</p><ActButton action={setProduct} hidden={{ w: slug, id, to: 'delete' }} className="btn bad">Xóa hẳn</ActButton></Sheet>}</div>
  </div></main>;
}
