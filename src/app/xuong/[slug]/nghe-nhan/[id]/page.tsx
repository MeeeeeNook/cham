import { getF, metaT } from '@/lib/lang';
import { and, eq } from 'drizzle-orm';
import { notFound } from 'next/navigation';
import { deleteArtisan, saveArtisan } from '@/actions/workshop';
import { ActButton, Field, Form, Images, Sheet, Submit } from '@/components/client';
import { Bar } from '@/components/ui';
import { Duo, FillEn } from '@/components/duo';
import { artisans, db } from '@/db';
import { pageWorkshop } from '@/lib/auth';
import { isId } from '@/lib/util';
export const generateMetadata = metaT('Nghệ nhân');
export default async function Page({ params }: { params: Promise<{ slug: string; id: string }> }) {
  const { T } = await getF();
  const { slug, id } = await params, { workshop: w } = await pageWorkshop(slug);
  const [a] = isId(id) ? await db.select().from(artisans).where(and(eq(artisans.id, id), eq(artisans.workshopId, w.id))) : [];
  if (!a && id !== 'moi') notFound();
  return <main className="page"><Bar title={a ? T("Sửa nghệ nhân") : T("Thêm nghệ nhân")} back={`/xuong/${slug}/nghe-nhan`} /><div className="stack l"><Form action={saveArtisan} hidden={{ w: slug, ...(a ? { id: a.id } : {}) }}><Images name="image" max={1} label={T("Ảnh chân dung")} initial={a?.imageId ? [a.imageId] : []} hint={T("Hỏi người trong ảnh trước khi đăng.")} /><Field label={T("Tên")} name="name" defaultValue={a?.name} /><Duo name="title" label={T("Việc làm hoặc danh hiệu")} vi={a?.title} en={a?.titleEn} max={80} optional ph="Thợ vẽ men lam" phEn="Blue-and-white painter" /><Field label={T("Năm sinh")} name="birth" inputMode="numeric" defaultValue={a?.birthYear ?? ''} optional /><Duo name="bio" label={T("Đôi nét về nghề")} vi={a?.bio} en={a?.bioEn} area rows={5} max={2000} optional voice /><FillEn /><Submit className="btn">{T("Lưu")}</Submit></Form>
    {a && <Sheet title={T("Xóa {0}?", a.name)} trigger={T("Xóa")} className="btn bad full"><p>{T("Hộ chiếu đã cấp vẫn giữ tên này. Sản phẩm sẽ không còn ghi người làm.")}</p><ActButton action={deleteArtisan} hidden={{ w: slug, id: a.id }} className="btn bad">{T("Xóa")}</ActButton></Sheet>}</div></main>;
}
