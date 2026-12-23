import { draftKeyFor } from '@/lib/draft-key';
import { getF } from '@/lib/lang';
import { getUser } from '@/lib/auth';
import { saveProduct } from '@/actions/workshop';
import type { products } from '@/db';
import { WriteHelp } from './ai';
import { Field, Form, Images, Select, StepsEditor, Submit } from './client';
import { Duo, FillEn } from './duo';
import { FormPreview } from './form-preview';
type P = typeof products.$inferSelect & { images: { imageId: string }[] };
/** Biểu mẫu sản phẩm. Mỗi ô nội dung có hai cột Việt, Anh; gửi duyệt cần đủ cả hai. */
export async function ProductForm({ w, craft, artisans, p }: { w: string; craft: string; artisans: { id: string; name: string }[]; p?: P }) {
  const [{ T, crafts }, user] = await Promise.all([getF(), getUser()]);
  const draftKey = draftKeyFor(user, `mon-${p?.id ?? w}`);
  return <div className="editor"><div className="pform stack"><Form action={saveProduct} hidden={{ w, ...(p ? { id: p.id } : {}) }} className="stack l" key={draftKey ?? 'preview'} keep={draftKey}>
    <section className="ss"><h2>{T("1. Ảnh và thông tin chính")}</h2><Images name="images" max={8} label={T("Ảnh sản phẩm")} initial={p?.images.map((i) => i.imageId)} hint={T("Ảnh đầu tiên là ảnh bìa. Nên có một ảnh toàn món, một ảnh cận cảnh, một ảnh lúc đang dùng.")} />
      <Duo name="name" label={T("Tên sản phẩm")} vi={p?.name} en={p?.nameEn} max={120} ph="Bình gốm men lam vẽ sen" phEn="Blue-and-white vase with lotus" /><Duo name="summary" label={T("Mô tả ngắn")} vi={p?.summary} en={p?.summaryEn} area rows={2} max={300} hint={T("Một hai câu, hiện ngay dưới tên. Nói món này là gì và có gì đáng chú ý.")} voice />
      <div className="duo"><Select label={T("Nghề")} name="craft" options={crafts} defaultValue={p?.craft ?? craft} />{artisans.length > 0 ? <Select label={T("Người làm")} name="artisan" options={Object.fromEntries(artisans.map((a) => [a.id, a.name]))} empty={T("Không ghi tên riêng")} defaultValue={p?.artisanId ?? ''} /> : <p className="small muted" style={{ alignSelf: 'end' }}>{T("Thêm người làm ở mục Nghệ nhân, tên họ sẽ hiện trên hộ chiếu.")}</p>}</div></section>
    <section className="ss"><h2>{T("2. Câu chuyện và nguồn gốc")}</h2><p className="d">{T("Phần khách đọc lâu nhất. Kể như đang nói với người khách ngồi trước mặt.")}</p><WriteHelp w={w} />
      <Duo name="story" label={T("Câu chuyện")} vi={p?.story} en={p?.storyEn} area rows={7} max={4000} voice ph="Món này làm thế nào, có gì khác, ai hay mua về làm gì" phEn="How it is made, what sets it apart, who buys it and why" /><Duo name="origin" label={T("Nguồn gốc, xuất xứ")} vi={p?.origin} en={p?.originEn} area rows={5} max={3000} optional voice ph="Kiểu dáng này có từ đâu, làng mình làm nó từ khi nào" phEn="Where this form comes from and how long the village has made it" /><Duo name="pattern" label={T("Hoa văn và ý nghĩa")} vi={p?.pattern} en={p?.patternEn} area rows={3} max={1200} optional /><Duo name="source" label={T("Nguyên liệu lấy từ đâu")} vi={p?.source} en={p?.sourceEn} area rows={2} max={600} optional /></section>
    <section className="ss"><h2>{T("3. Cách làm từng bước")}</h2><p className="d">{T("Mỗi bước một ảnh chụp lúc đang làm. Bốn đến sáu bước là vừa.")}</p><StepsEditor initial={(p?.steps ?? []).map((s, i) => ({ ...s, titleEn: p?.stepsEn[i]?.title, detailEn: p?.stepsEn[i]?.detail }))} /></section>
    <section className="ss"><h2>{T("4. Thông số, cách dùng")}</h2><Duo name="materials" label={T("Chất liệu")} vi={p?.materials} en={p?.materialsEn} max={300} ph="Đất sét trắng, men tro" phEn="White clay, ash glaze" /><Duo name="technique" label={T("Kỹ thuật")} vi={p?.technique} en={p?.techniqueEn} max={300} optional /><Duo name="dimensions" label={T("Kích thước")} vi={p?.dimensions} en={p?.dimensionsEn} max={120} optional ph="Cao 28 cm, đường kính 16 cm" phEn="28 cm tall, 16 cm across" />
      <div className="three3"><Field label={T("Khối lượng")} name="weight" defaultValue={p?.weight} optional /><Field label={T("Số ngày làm")} name="makingDays" inputMode="numeric" defaultValue={p?.makingDays ?? ''} optional /><Select label={T("Hạng OCOP")} name="ocop" options={{ 3: '3 sao', 4: '4 sao', 5: '5 sao' }} empty={T("Chưa có")} defaultValue={p?.ocop ?? ''} /></div>
      <Duo name="usage" label={T("Dùng thế nào")} vi={p?.usage} en={p?.usageEn} area rows={3} max={1200} optional /><Duo name="care" label={T("Giữ gìn, sửa chữa")} vi={p?.care} en={p?.careEn} area rows={3} max={900} optional /></section>
    <section className="ss"><FillEn /><p className="small muted">{T("Gửi duyệt cần đủ tiếng Anh cho mọi ô đã viết tiếng Việt. Thiếu ô nào hệ thống sẽ báo tên ô đó. Lưu nháp thì lúc nào cũng được.")}</p><div className="acts"><Submit className="btn alt" name="go" value="draft">{T("Lưu nháp")}</Submit><Submit className="btn" name="go" value="active">{T("Gửi duyệt")}</Submit></div></section>
  </Form></div><FormPreview /></div>;
}
