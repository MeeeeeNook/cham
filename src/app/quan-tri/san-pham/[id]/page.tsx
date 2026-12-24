import Link from 'next/link';
import { notFound } from 'next/navigation';
import { eq } from 'drizzle-orm';
import { renameProduct, reviewProduct } from '@/actions/admin';
import { Field, Form, Sheet, Submit } from '@/components/client';
import { Publish, TwoLang, type EnRow } from '@/components/en-editor';
import { Bar, Kv, statusKind } from '@/components/ui';
import { db, products } from '@/db';
import { pageAdmin } from '@/lib/auth';
import { craftName, PRODUCT_STATUS } from '@/lib/format';
import { isId } from '@/lib/util';
import { one, type SP } from '@/lib/query';
export const metadata = { title: 'Duyệt sản phẩm' };
export default async function Page({ params, searchParams }: { params: Promise<{ id: string }>; searchParams: SP }) {
  await pageAdmin();
  const { id } = await params, s = await searchParams;
  const p = isId(id) ? await db.query.products.findFirst({ where: eq(products.id, id), with: { workshop: true, artisan: true, images: { orderBy: (i, { asc }) => asc(i.position) } } }) : null;
  if (!p) notFound();
  const r = (label: string, vi: string, en: string): EnRow => ({ k: label, label, vi, en });
  const rows = [r('Tên', p.name, p.nameEn), r('Mô tả ngắn', p.summary, p.summaryEn), r('Câu chuyện', p.story, p.storyEn), r('Nguồn gốc', p.origin, p.originEn), r('Hoa văn, ý nghĩa', p.pattern, p.patternEn), r('Nguyên liệu lấy từ đâu', p.source, p.sourceEn), r('Chất liệu', p.materials, p.materialsEn), r('Kỹ thuật', p.technique, p.techniqueEn), r('Kích thước', p.dimensions, p.dimensionsEn), r('Dùng thế nào', p.usage, p.usageEn), r('Bảo quản', p.care, p.careEn), ...p.steps.map((s, i) => r(`Bước ${i + 1}`, `${s.title}\n${s.detail}`.trim(), `${p.stepsEn[i]?.title ?? ''}\n${p.stepsEn[i]?.detail ?? ''}`.trim()))];
  const pending = p.status === 'pending', edit = one(s.sua) === '1';
  return <main className="page wide"><Bar title={p.name} back="/quan-tri/san-pham"><span className={`tag ${statusKind(p.status)}`}>{PRODUCT_STATUS[p.status]}</span></Bar>{one(s.luu) && <p className="msg ok" role="status">Đã lưu tên sản phẩm.</p>}
    {edit ? <section className="card stack l" style={{ maxWidth: 740 }}><h2>Sửa tên sản phẩm</h2><p className="muted">Giữ nguyên nội dung, ảnh, nguồn gốc, đường dẫn và trạng thái duyệt. Tên cần đúng với món đồ hoặc thiết kế được giới thiệu.</p><Form action={renameProduct} hidden={{ id, seen: p.updatedAt.toISOString(), statusSeen: p.status }} className="stack"><Field label="Tên sản phẩm" name="name" defaultValue={p.name} maxLength={120} required /><Field label="Tên tiếng Anh" name="nameEn" defaultValue={p.nameEn} maxLength={156} optional={!p.nameEn} required={!!p.nameEn} /><div className="acts"><Submit className="btn">Lưu thay đổi</Submit><Link className="btn alt" href={`/quan-tri/san-pham/${id}`}>Hủy</Link></div></Form></section> : <><div className="acts"><Link className="btn alt" href="?sua=1">Sửa tên sản phẩm</Link></div><div className="pdt"><div className="stack">
    <div className="phs">{p.images.map((i, n) => <img key={i.imageId} src={`/anh/${i.imageId}`} alt={`Ảnh ${n + 1}`} />)}{p.steps.filter((x) => x.image).map((x, n) => <img key={`b${n}`} src={`/anh/${x.image}`} alt={x.title} />)}</div>
    <div className="card"><Kv rows={[['Xưởng', <Link key="w" className="link" href={`/quan-tri/co-so/${p.workshop.id}`}>{p.workshop.name}</Link>], ['Nghề', craftName(p.craft)], ['Người làm', p.artisan?.name], ['Khối lượng', p.weight], ['OCOP', p.ocop ? `${p.ocop} sao, cần xem giấy chứng nhận` : null], ['Điện thoại', <a key="t" className="link" href={`tel:${p.workshop.phone}`}>{p.workshop.phone}</a>]]} /></div>
    {p.status === 'active' && <Link className="btn alt" href={`/san-pham/${p.slug ?? id}`}>Xem trang công khai</Link>}{(p.status === 'active' || p.status === 'archived') && <Sheet title="Gỡ sản phẩm này?" trigger="Gỡ khỏi trang" className="btn bad"><p>Trang sản phẩm đóng lại, xưởng nhận lý do và sửa rồi gửi duyệt lại được. Hộ chiếu đã cấp vẫn mở như cũ.</p><Form action={reviewProduct} hidden={{ id, go: 'down' }}><Field label="Lý do, xưởng sẽ đọc được" name="note" area rows={3} /><Submit className="btn bad full">Gỡ khỏi trang</Submit></Form></Sheet>}</div>
    <div className="stack l">{p.reviewNote && <p className="msg info"><b>Lời nhắn lần trước</b>{p.reviewNote}</p>}
    {pending && <section className="card stack"><h2>Trước khi đăng, xem lại</h2><ul className="ob-list">{['Ảnh rõ, đúng món đồ, không có chữ quảng cáo', 'Chất liệu và cách làm hợp lý với nghề', 'Không ghi danh hiệu, năm hay công dụng không kiểm chứng được', 'Tiếng Anh khớp với tiếng Việt, giữ nguyên tên người và tên làng'].map((x) => <li key={x}><span className="tick off" style={{ background: 'var(--wash)' }} />{x}</li>)}</ul></section>}
    <section className="stack"><h2>Nội dung</h2><p className="muted">Người bán tự viết cả hai thứ tiếng. Sai hay thiếu thì bấm Trả lại và ghi rõ chỗ cần sửa.</p><TwoLang rows={rows} /></section>
    {pending && <div className="acts"><Publish id={id} seen={p.updatedAt.toISOString()} /><Sheet title="Trả lại để sửa" trigger="Trả lại để sửa" className="btn bad"><Form action={reviewProduct} hidden={{ id, go: 'back' }}><Field label="Cần sửa gì? Xưởng sẽ đọc được" name="note" area rows={3} placeholder="Ví dụ: ảnh bị mờ, chụp lại nơi sáng hơn" /><Submit className="btn bad full">Trả lại</Submit></Form></Sheet></div>}</div></div></>}</main>;
}
