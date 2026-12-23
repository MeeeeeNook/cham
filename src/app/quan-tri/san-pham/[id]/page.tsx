import Link from 'next/link';
import { notFound } from 'next/navigation';
import { eq } from 'drizzle-orm';
import { reviewProduct } from '@/actions/admin';
import { Field, Form, Sheet, Submit } from '@/components/client';
import { ReviewForm, type EnRow } from '@/components/en-editor';
import { Bar, Kv, statusKind } from '@/components/ui';
import { db, products } from '@/db';
import { pageAdmin } from '@/lib/auth';
import { craftName, money, PRODUCT_STATUS } from '@/lib/format';
import { isId } from '@/lib/util';
export const metadata = { title: 'Duyệt sản phẩm' };
export default async function Page({ params }: { params: Promise<{ id: string }> }) {
  await pageAdmin();
  const { id } = await params;
  const p = isId(id) ? await db.query.products.findFirst({ where: eq(products.id, id), with: { workshop: true, artisan: true, images: { orderBy: (i, { asc }) => asc(i.position) } } }) : null;
  if (!p) notFound();
  const r = (k: string, label: string, vi: string, en: string, long = false): EnRow => ({ k, name: k, label, vi, en, long });
  const rows: EnRow[] = [r('nameEn', 'Tên', p.name, p.nameEn), r('summaryEn', 'Mô tả ngắn', p.summary, p.summaryEn, true), r('storyEn', 'Câu chuyện', p.story, p.storyEn, true), r('materialsEn', 'Chất liệu', p.materials, p.materialsEn), r('techniqueEn', 'Kỹ thuật', p.technique, p.techniqueEn), r('patternEn', 'Hoa văn', p.pattern, p.patternEn), r('sourceEn', 'Nguồn nguyên liệu', p.source, p.sourceEn), r('dimensionsEn', 'Kích thước', p.dimensions, p.dimensionsEn), r('careEn', 'Bảo quản', p.care, p.careEn, true),
    ...p.steps.flatMap((s, i): EnRow[] => [{ k: `s${i}t`, name: 'stepEn_title', label: `Bước ${i + 1}`, vi: s.title, en: p.stepsEn[i]?.title ?? '' }, { k: `s${i}d`, name: 'stepEn_detail', label: `Bước ${i + 1}, mô tả`, vi: s.detail, en: p.stepsEn[i]?.detail ?? '', long: true }])];
  const pending = p.status === 'pending';
  return <main className="page"><Bar title={p.name} back="/quan-tri/san-pham" /><div className="stack l">
    <div className="row wrap"><span className={`tag ${statusKind(p.status)}`}>{PRODUCT_STATUS[p.status]}</span>{p.workshop.demo && <span className="tag">Dữ liệu mẫu</span>}</div>
    {p.reviewNote && <p className="msg info">{p.reviewNote}</p>}
    <div className={`gal ${p.images.length > 1 ? 'many' : ''}`}>{p.images.map((i, n) => <img key={i.imageId} src={`/anh/${i.imageId}`} alt={`Ảnh ${n + 1}`} />)}</div>
    {pending && <section className="card stack"><h2>Trước khi đăng, xem lại</h2><ul className="ob-list">{['Ảnh rõ, đúng món đồ, không có chữ quảng cáo', 'Chất liệu và cách làm hợp lý với nghề', 'Không ghi danh hiệu, năm hay công dụng không kiểm chứng được', 'Bản tiếng Anh đúng nghĩa, giữ nguyên tên người và tên làng'].map((x) => <li key={x}><span className="tick off" style={{ background: 'var(--wash)' }} />{x}</li>)}</ul></section>}
    <div className="card"><Kv rows={[['Cơ sở', <Link key="w" className="link" href={`/quan-tri/co-so/${p.workshop.id}`}>{p.workshop.name}</Link>], ['Nghề', craftName(p.craft)], ['Người làm', p.artisan?.name], ['Giá', p.forSale && p.price != null ? `${money(p.price)}, còn ${p.stock}` : 'Chỉ trưng bày'], ['Khối lượng', p.weight], ['OCOP', p.ocop ? `${p.ocop} sao, cần xem giấy chứng nhận` : null], ['Điện thoại', <a key="t" className="link" href={`tel:${p.workshop.phone}`}>{p.workshop.phone}</a>]]} /></div>
    <section className="stack"><h2>Nội dung và bản tiếng Anh</h2><ReviewForm key={p.updatedAt.toISOString()} id={id} seen={p.updatedAt.toISOString()} rows={rows} pending={pending} /></section>
    {pending && <Sheet title="Trả lại để sửa" trigger="Trả lại để sửa" className="btn bad full"><Form action={reviewProduct} hidden={{ id, go: 'back' }}><Field label="Cần sửa gì? Cơ sở sẽ đọc được" name="note" area rows={3} placeholder="Ví dụ: ảnh bị mờ, chụp lại nơi sáng hơn" /><Submit className="btn bad full">Trả lại</Submit></Form></Sheet>}
    {p.status === 'active' && <Link className="btn alt" href={`/san-pham/${id}`}>Xem trang công khai</Link>}</div></main>;
}
