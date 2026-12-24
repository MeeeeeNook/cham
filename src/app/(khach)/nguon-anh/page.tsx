import { isNotNull } from 'drizzle-orm';
import { Crumbs } from '@/components/ui';
import { db, images } from '@/db';
import { getF, meta } from '@/lib/lang';
export const generateMetadata = meta('Nguồn ảnh', 'Photo credits');
export default async function Page() {
  const { t } = await getF();
  const rows = await db.select({ id: images.id, c: images.credit }).from(images).where(isNotNull(images.credit)).orderBy(images.createdAt);
  return <main className="wrap" style={{ paddingBottom: 48 }}><Crumbs items={[[t('Trang chủ', 'Home'), '/'], [t('Nguồn ảnh', 'Photo credits')]]} />
    <div className="head" style={{ padding: '4px 0 18px' }}><h1>{t('Nguồn ảnh', 'Photo credits')}</h1><p>{t('Những ảnh dưới đây do các tác giả trên Wikimedia Commons chia sẻ. CHẠM có cắt gọn khung hình, ảnh đã cắt giữ nguyên giấy phép của ảnh gốc. Ảnh dùng để giới thiệu loại sản phẩm, tác giả ảnh không liên quan tới các xưởng trên trang.', 'These photos were shared by their authors on Wikimedia Commons. CHẠM has cropped some of them, and the crops keep the licence of the original. They show the type of product; the photographers are not connected to the workshops on this site.')}</p></div>
    <div className="crs">{rows.map((r) => <figure key={r.id}><img src={`/anh/${r.id}`} alt="" loading="lazy" /><figcaption><a className="link" href={r.c!.url} target="_blank" rel="noreferrer">{r.c!.by}</a><br />{r.c!.lic}</figcaption></figure>)}</div></main>;
}
