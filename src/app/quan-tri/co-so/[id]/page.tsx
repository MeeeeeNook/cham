import Link from 'next/link';
import { notFound } from 'next/navigation';
import { count, eq } from 'drizzle-orm';
import { giftPlan, reviewWorkshop, saveWorkshopEn } from '@/actions/admin';
import { ActButton, Field, Form, Select, Sheet, Submit } from '@/components/client';
import { EnFields, type EnRow } from '@/components/en-editor';
import { Bar, Kv, statusKind } from '@/components/ui';
import { db, orders, products, workshops } from '@/db';
import { pageAdmin } from '@/lib/auth';
import { craftName, num, when, WORKSHOP_STATUS } from '@/lib/format';
import { planOf } from '@/lib/passport';
import { isId } from '@/lib/util';
export const metadata = { title: 'Cơ sở' };
export default async function Page({ params }: { params: Promise<{ id: string }> }) {
  await pageAdmin();
  const { id } = await params;
  const w = isId(id) ? await db.query.workshops.findFirst({ where: eq(workshops.id, id), with: { owner: { columns: { name: true, phone: true, email: true } }, village: true, artisans: true } }) : null;
  if (!w) notFound();
  const [plan, [p], [o]] = await Promise.all([planOf(id), db.select({ n: count() }).from(products).where(eq(products.workshopId, id)), db.select({ n: count() }).from(orders).where(eq(orders.workshopId, id))]);
  const rows: EnRow[] = [{ k: 'aboutEn', name: 'aboutEn', label: 'Giới thiệu', vi: w.about, en: w.aboutEn, long: true }, ...w.artisans.flatMap((a, i): EnRow[] => [{ k: `t${i}`, name: `t_${a.id}`, label: `${a.name}, danh hiệu`, vi: a.title, en: a.titleEn }, { k: `b${i}`, name: `b_${a.id}`, label: `${a.name}, tiểu sử`, vi: a.bio, en: a.bioEn, long: true }])].filter((r) => r.vi);
  const Note = ({ to, title, trigger }: { to: string; title: string; trigger: string }) => <Sheet title={title} trigger={trigger} className="btn bad"><Form action={reviewWorkshop} hidden={{ id, to }}><Field label="Lý do, cơ sở sẽ đọc được" name="note" area rows={3} /><Submit className="btn bad full">{trigger}</Submit></Form></Sheet>;
  return <main className="page"><Bar title={w.name} back="/quan-tri/co-so" /><div className="stack l"><span className={`tag ${statusKind(w.status)}`} style={{ justifySelf: 'start' }}>{WORKSHOP_STATUS[w.status]}</span>{w.reviewNote && <p className="msg info">{w.reviewNote}</p>}
    {w.coverId && <img src={`/anh/${w.coverId}`} alt="Ảnh xưởng" style={{ borderRadius: 16, width: '100%' }} />}
    <div className="card"><Kv rows={[['Nghề', craftName(w.craft)], ['Làng', w.village?.name], ['Địa chỉ', `${w.address}, ${w.province}`], ['Điện thoại', <a key="t" className="link" href={`tel:${w.phone}`}>{w.phone}</a>], ['Chủ tài khoản', `${w.owner.name}, ${w.owner.phone ?? w.owner.email}`], ['Từ năm', w.founded], ['Gửi lúc', when(w.createdAt)], ['Gói', `${plan.name}, đã cấp ${num(plan.used)}`], ['Sản phẩm', num(p.n)], ['Đơn hàng', num(o.n)], ['Giới thiệu', w.about && <span key="a" className="pre">{w.about}</span>]]} /></div>
    <div className="btns">{w.status !== 'approved' && <ActButton action={reviewWorkshop} hidden={{ id, to: 'approved' }} className="btn">{w.status === 'suspended' ? 'Mở khóa' : 'Duyệt'}</ActButton>}{w.status === 'pending' && <Note to="rejected" title="Yêu cầu sửa hồ sơ" trigger="Yêu cầu sửa" />}{w.status === 'approved' && <Note to="suspended" title="Tạm khóa cơ sở?" trigger="Tạm khóa" />}</div>{w.status === 'approved' && <Link className="btn alt" href={`/co-so/${w.slug}`}>Xem trang công khai</Link>}{w.status === 'approved' && !plan.sub && <Sheet title="Tặng gói 3 tháng" trigger="Tặng gói 3 tháng"><p>Dành cho cơ sở ở làng thí điểm. Hết 3 tháng, cơ sở tự về mức dùng thử.</p><Form action={giftPlan} hidden={{ id }}><Select label="Gói" name="plan" options={{ starter: 'Starter', pro: 'Pro, có NFC', export: 'Export' }} defaultValue="pro" /><Submit>Tặng gói</Submit></Form></Sheet>}{rows.length > 0 && <section className="stack"><h2>Bản tiếng Anh</h2><Form action={saveWorkshopEn} hidden={{ id }} className="stack l"><EnFields rows={rows} /><Submit>Lưu bản tiếng Anh</Submit></Form></section>}</div></main>;
}
