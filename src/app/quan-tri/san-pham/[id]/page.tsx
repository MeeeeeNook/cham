import Link from 'next/link';
import { notFound } from 'next/navigation';
import { eq } from 'drizzle-orm';
import { reviewProduct } from '@/actions/admin';
import { Field, Form, Sheet, Submit } from '@/components/client';
import { Publish, TwoLang, type EnRow } from '@/components/en-editor';
import { Bar, Kv, statusKind } from '@/components/ui';
import { db, products } from '@/db';
import { pageAdmin } from '@/lib/auth';
import { craftName, PRODUCT_STATUS } from '@/lib/format';
import { productSeen } from '@/lib/review-snapshot';
import { isId } from '@/lib/util';
export const metadata = { title: 'Duyệt sản phẩm' };
export default async function Page({ params }: { params: Promise<{ id: string }> }) {
  await pageAdmin();
  const { id } = await params;
  const p = isId(id) ? await db.query.products.findFirst({ where: eq(products.id, id), with: { workshop: true, artisan: true, images: { orderBy: (i, { asc }) => asc(i.position) } } }) : null;
  if (!p) notFound();
  const r = (label: string, vi: string, en: string): EnRow => ({ k: label, label, vi, en });
  const rows = [r('Tên', p.name, p.nameEn), r('Mô tả ngắn', p.summary, p.summaryEn), r('Câu chuyện', p.story, p.storyEn), r('Nguồn gốc', p.origin, p.originEn), r('Hoa văn, ý nghĩa', p.pattern, p.patternEn), r('Nguyên liệu lấy từ đâu', p.source, p.sourceEn), r('Chất liệu', p.materials, p.materialsEn), r('Kỹ thuật', p.technique, p.techniqueEn), r('Kích thước', p.dimensions, p.dimensionsEn), r('Dùng thế nào', p.usage, p.usageEn), r('Bảo quản', p.care, p.careEn), ...p.steps.map((s, i) => r(`Bước ${i + 1}`, `${s.title}\n${s.detail}`.trim(), `${p.stepsEn[i]?.title ?? ''}\n${p.stepsEn[i]?.detail ?? ''}`.trim()))];
  const seen = productSeen(p,p.images);
  const pending = p.status === 'pending';
  return <main className="page wide"><Bar title={p.name} back="/quan-tri/san-pham"><span className={`tag ${statusKind(p.status)}`}>{PRODUCT_STATUS[p.status]}</span></Bar><div className="pdt"><div className="stack">
    <div className="phs">{p.images.map((i, n) => <img key={i.imageId} src={`/anh/${i.imageId}`} alt={`Ảnh ${n + 1}`} />)}{p.steps.filter((x) => x.image).map((x, n) => <img key={`b${n}`} src={`/anh/${x.image}`} alt={x.title} />)}</div>
    <div className="card"><Kv rows={[['Xưởng', <Link key="w" className="link" href={`/quan-tri/co-so/${p.workshop.id}`}>{p.workshop.name}</Link>], ['Nghề', craftName(p.craft)], ['Người làm', p.artisan?.name], ['Khối lượng', p.weight], ['OCOP', p.ocop ? `${p.ocop} sao, cần xem giấy chứng nhận` : null], ['Điện thoại', <a key="t" className="link" href={`tel:${p.workshop.phone}`}>{p.workshop.phone}</a>]]} /></div>
    {p.status === 'active' && <Link className="btn alt" href={`/san-pham/${p.slug ?? id}`}>Xem trang công khai</Link>}{(p.status === 'active' || p.status === 'archived') && <Sheet title="Gỡ sản phẩm này?" trigger="Gỡ khỏi trang" className="btn bad"><p>Trang sản phẩm đóng lại, xưởng nhận lý do và sửa rồi gửi duyệt lại được. Hộ chiếu đã cấp vẫn mở như cũ.</p><Form action={reviewProduct} hidden={{ id, go: 'down', seen }}><Field label="Lý do, xưởng sẽ đọc được" name="note" area rows={3} /><Submit className="btn bad full">Gỡ khỏi trang</Submit></Form></Sheet>}</div>
    <div className="stack l">{p.reviewNote && <p className="msg info"><b>Lời nhắn lần trước</b>{p.reviewNote}</p>}
    {pending && <section className="card stack"><h2>Trước khi đăng, xem lại</h2><ul className="ob-list">{['Ảnh rõ, đúng món đồ, không có chữ quảng cáo', 'Chất liệu và cách làm hợp lý với nghề', 'Không ghi danh hiệu, năm hay công dụng không kiểm chứng được', 'Tiếng Anh khớp với tiếng Việt, giữ nguyên tên người và tên làng'].map((x) => <li key={x}><span className="tick off" style={{ background: 'var(--wash)' }} />{x}</li>)}</ul></section>}
    <section className="stack"><h2>Nội dung</h2><p className="muted">Người bán tự viết cả hai thứ tiếng. Sai hay thiếu thì bấm Trả lại và ghi rõ chỗ cần sửa.</p><TwoLang rows={rows} /></section>
    {pending && <div className="acts"><Publish id={id} seen={seen} /><Sheet title="Trả lại để sửa" trigger="Trả lại để sửa" className="btn bad"><Form action={reviewProduct} hidden={{ id, go: 'back', seen }}><Field label="Cần sửa gì? Xưởng sẽ đọc được" name="note" area rows={3} placeholder="Ví dụ: ảnh bị mờ, chụp lại nơi sáng hơn" /><Submit className="btn bad full">Trả lại</Submit></Form></Sheet></div>}</div></div></main>;
}
