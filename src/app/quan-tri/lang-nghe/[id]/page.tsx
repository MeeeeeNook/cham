import { eq } from 'drizzle-orm';
import { notFound } from 'next/navigation';
import { deleteVillage, saveVillage, setManager } from '@/actions/admin';
import { ActButton, Field, Form, Select, Sheet, Submit } from '@/components/client';
import { Bar } from '@/components/ui';
import { db, villageManagers, villages } from '@/db';
import { pageAdmin } from '@/lib/auth';
import { CRAFTS, PROVINCES } from '@/lib/format';
import { isId } from '@/lib/util';
export const metadata = { title: 'Làng nghề' };
export default async function Page({ params }: { params: Promise<{ id: string }> }) {
  await pageAdmin();
  const { id } = await params, [v] = isId(id) ? await db.select().from(villages).where(eq(villages.id, id)) : [];
  if (!v && id !== 'moi') notFound();
  const ms = v ? await db.query.villageManagers.findMany({ where: eq(villageManagers.villageId, v.id), with: { user: { columns: { name: true } } } }) : [];
  return <main className="page"><Bar title={v ? v.name : 'Thêm làng nghề'} back="/quan-tri/lang-nghe" /><div className="stack l"><Form action={saveVillage} hidden={v ? { id: v.id } : {}}><Field label="Tên làng" name="name" defaultValue={v?.name} /><Select label="Nghề" name="craft" options={CRAFTS} empty="Chọn nghề" defaultValue={v?.craft ?? ''} /><Select label="Tỉnh, thành phố" name="province" options={PROVINCES} empty="Chọn tỉnh thành" defaultValue={v?.province ?? ''} /><Field label="Giới thiệu" name="about" area defaultValue={v?.about} /><Field label="Giới thiệu tiếng Anh" name="aboutEn" area defaultValue={v?.aboutEn} /><Submit>Lưu</Submit></Form>{v && <section className="card stack"><h2>Ban quản lý làng</h2><p className="muted">Người ở đây xem được số liệu tổng hợp của làng và cảnh báo hàng nhái, không sửa được gì.</p>{ms.map((m) => <div key={m.userId} className="between"><span>{m.user.name}</span><ActButton action={setManager} hidden={{ id: v.id, user: m.userId }} className="btn alt sm">Gỡ</ActButton></div>)}<Form action={setManager} hidden={{ id: v.id }} reset><Field label="Số điện thoại hoặc email" name="contact" /><Submit className="btn alt">Thêm người xem</Submit></Form></section>}{v && <Sheet title={`Xóa ${v.name}?`} trigger="Xóa" className="btn bad full"><p>Xưởng thuộc làng này vẫn còn, chỉ bỏ liên kết với làng.</p><Form action={deleteVillage} hidden={{ id: v.id }}><Submit className="btn bad full">Xóa</Submit></Form></Sheet>}</div></main>;
}
