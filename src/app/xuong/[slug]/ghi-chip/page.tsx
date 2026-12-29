import Link from 'next/link';
import { and, eq, isNull, sql } from 'drizzle-orm';
import { ChipButton } from '@/components/chip-button';
import { Bar, Empty, Thumb } from '@/components/ui';
import { db, nfcTags, passports, products } from '@/db';
import { pageWorkshop } from '@/lib/auth';
import { getF, meta } from '@/lib/lang';
import { planOf } from '@/lib/passport';
import { inStock } from '@/lib/stock';
export const generateMetadata = meta('Ghi chip NFC', 'Write NFC chips');
export default async function Page({ params }: { params: Promise<{ slug: string }> }) {
  const { t, num } = await getF(), { workshop: w } = await pageWorkshop((await params).slug), b = `/xuong/${w.slug}`, plan = await planOf(w.id);
  const rows = plan.nfc && w.status === 'approved' ? await db.select({ id: products.id, name: products.name, craft: products.craft, img: sql<string | null>`(select i.image_id from cham.product_images i where i.product_id = ${products.id} order by i.position limit 1)`, n: sql<number>`count(*)::int` }).from(passports).innerJoin(products, eq(products.id, passports.productId)).leftJoin(nfcTags, eq(nfcTags.passportId, passports.id)).where(and(eq(passports.workshopId, w.id), inStock, isNull(nfcTags.id))).groupBy(products.id).orderBy(products.name) : [];
  return <main className="page"><Bar title={t('Ghi chip NFC', 'Write NFC chips')} back={b} />{!plan.nfc ? <Empty title={t('Gói này chưa có tem NFC', 'Your plan has no NFC tags')} text={t('Chip chống giả có trong gói Pro và Export.', 'Anti-copy chips come with the Pro and Export plans.')}><Link className="btn" href={`${b}/goi`}>{t('Xem các gói', 'See plans')}</Link></Empty>
    : !rows.length ? <Empty title={t('Món nào cũng có chip rồi', 'Every piece has a chip')} text={t('In tem cho món mới, rồi quay lại đây ghi chip.', 'Print tags for new pieces, then come back.')}><Link className="btn" href={`${b}/ho-chieu/cap`}>{t('In tem QR', 'Print QR tags')}</Link></Empty>
      : <div className="stack l"><p>{t('Chọn sản phẩm, rồi áp từng chip NTAG 424 DNA vào lưng máy. Mỗi chip tự gắn vào món kế tiếp, theo đúng số trên tem.', 'Choose a product, then touch NTAG 424 DNA chips to the phone one by one. Each chip goes to the next piece, in tag order.')}</p><div className="chipl">{rows.map((r) => <div key={r.id}><Thumb id={r.img} craft={r.craft} /><span className="grow"><b className="b">{r.name}</b><span className="small muted" style={{ display: 'block' }}>{t(`${num(r.n)} món chưa có chip`, `${num(r.n)} without a chip`)}</span></span><ChipButton w={w.slug} product={r.id} className="btn sm">{t('Ghi', 'Write')}</ChipButton></div>)}</div></div>}</main>;
}
