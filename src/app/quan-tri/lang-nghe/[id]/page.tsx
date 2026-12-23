import { eq } from 'drizzle-orm';
import { notFound } from 'next/navigation';
import { deleteVillage, saveVillage } from '@/actions/admin';
import { Field, Form, Select, Sheet, Submit } from '@/components/client';
import { Bar } from '@/components/ui';
import { db, villages } from '@/db';
import { pageAdmin } from '@/lib/auth';
import { CRAFTS, PROVINCES } from '@/lib/format';
import { isId } from '@/lib/util';
export const metadata = { title: 'Làng nghề' };
export default async function Page({ params }: { params: Promise<{ id: string }> }) {
  await pageAdmin();
  const { id } = await params, [v] = isId(id) ? await db.select().from(villages).where(eq(villages.id, id)) : [];
  if (!v && id !== 'moi') notFound();
  return <main className="page"><Bar title={v ? v.name : 'Thêm làng nghề'} back="/quan-tri/lang-nghe" /><div className="stack l"><Form action={saveVillage} hidden={v ? { id: v.id } : {}}><Field label="Tên làng" name="name" defaultValue={v?.name} /><Select label="Nghề" name="craft" options={CRAFTS} empty="Chọn nghề" defaultValue={v?.craft ?? ''} /><Select label="Tỉnh, thành phố" name="province" options={PROVINCES} empty="Chọn tỉnh thành" defaultValue={v?.province ?? ''} /><Field label="Giới thiệu" name="about" area defaultValue={v?.about} /><Submit>Lưu</Submit></Form>{v && <Sheet title={`Xóa ${v.name}?`} trigger="Xóa" className="btn bad full"><p>Cơ sở thuộc làng này vẫn còn, chỉ bỏ liên kết với làng.</p><Form action={deleteVillage} hidden={{ id: v.id }}><Submit className="btn bad full">Xóa</Submit></Form></Sheet>}</div></main>;
}
