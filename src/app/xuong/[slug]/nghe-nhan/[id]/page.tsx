import { and, eq } from 'drizzle-orm';
import { notFound } from 'next/navigation';
import { deleteArtisan, saveArtisan } from '@/actions/workshop';
import { ActButton, Field, Form, Images, Sheet, Submit } from '@/components/client';
import { Bar } from '@/components/ui';
import { artisans, db } from '@/db';
import { pageWorkshop } from '@/lib/auth';
import { isId } from '@/lib/util';
export const metadata = { title: 'Nghệ nhân' };
export default async function Page({ params }: { params: Promise<{ slug: string; id: string }> }) {
  const { slug, id } = await params, { workshop: w } = await pageWorkshop(slug);
  const [a] = isId(id) ? await db.select().from(artisans).where(and(eq(artisans.id, id), eq(artisans.workshopId, w.id))) : [];
  if (!a && id !== 'moi') notFound();
  return <main className="page"><Bar title={a ? 'Sửa nghệ nhân' : 'Thêm nghệ nhân'} back={`/xuong/${slug}/nghe-nhan`} /><div className="stack l"><Form action={saveArtisan} hidden={{ w: slug, ...(a ? { id: a.id } : {}) }}><Images name="image" max={1} label="Ảnh chân dung" initial={a?.imageId ? [a.imageId] : []} hint="Hỏi người trong ảnh trước khi đăng." /><Field label="Tên" name="name" defaultValue={a?.name} /><Field label="Việc làm hoặc danh hiệu" name="title" defaultValue={a?.title} placeholder="Ví dụ: Thợ vẽ men" optional /><Field label="Năm sinh" name="birth" inputMode="numeric" defaultValue={a?.birthYear ?? ''} optional /><Field label="Đôi nét về nghề" name="bio" area voice defaultValue={a?.bio} optional maxLength={2000} /><Submit>Lưu</Submit></Form>
    {a && <Sheet title={`Xóa ${a.name}?`} trigger="Xóa" className="btn bad full"><p>Hộ chiếu đã cấp vẫn giữ tên này. Sản phẩm sẽ không còn ghi người làm.</p><ActButton action={deleteArtisan} hidden={{ w: slug, id: a.id }} className="btn bad">Xóa</ActButton></Sheet>}</div></main>;
}
