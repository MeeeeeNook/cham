import Link from 'next/link';
import { and, eq, isNull, sql } from 'drizzle-orm';
import { ChipButton } from '@/components/chip-button';
import { Bar, Empty, Thumb } from '@/components/ui';
import { db, nfcTags, passports, products } from '@/db';
import { pageWorkshop } from '@/lib/auth';
import { getF, meta } from '@/lib/lang';
import { planOf } from '@/lib/passport';
import { inStock } from '@/lib/stock';
export const generateMetadata = meta('Ghi thẻ NFC', 'Write NFC tags');
export default async function Page({ params }: { params: Promise<{ slug: string }> }) {
  const { t, num } = await getF(), { workshop: w } = await pageWorkshop((await params).slug), b = `/xuong/${w.slug}`, plan = await planOf(w.id);
  const rows = w.status === 'approved' ? await db.select({ id: products.id, name: products.name, craft: products.craft, img: sql<string | null>`(select i.image_id from cham.product_images i where i.product_id = ${products.id} order by i.position limit 1)`, n: sql<number>`count(*)::int` }).from(passports).innerJoin(products, eq(products.id, passports.productId)).leftJoin(nfcTags, eq(nfcTags.passportId, passports.id)).where(and(eq(passports.workshopId, w.id), inStock, isNull(nfcTags.id), isNull(passports.plainAt))).groupBy(products.id).orderBy(products.name) : [];
  return <main className="page"><Bar title={t('Ghi thẻ NFC', 'Write NFC tags')} back={b} />{!rows.length ? <Empty title={t('Món nào cũng có thẻ rồi', 'Every piece has a tag')} text={t('In tem cho món mới, rồi quay lại đây ghi thẻ.', 'Print tags for new pieces, then come back.')}><Link className="btn" href={`${b}/ho-chieu/cap`}>{t('In tem QR', 'Print QR tags')}</Link></Empty>
      : <div className="stack l"><p>{t('Chọn sản phẩm rồi áp thẻ vào lưng máy. App tự nhận loại thẻ, hỏi lại rồi mới ghi. Mỗi thẻ gắn vào món kế tiếp, theo đúng số trên tem.', 'Choose a product, then touch a tag to the phone. The app recognises the tag, asks you to confirm, then writes. Each tag goes to the next piece, in tag order.')}</p><div className="chipl">{rows.map((r) => <div key={r.id}><Thumb id={r.img} craft={r.craft} /><span className="grow"><b className="b">{r.name}</b><span className="small muted" style={{ display: 'block' }}>{t(`${num(r.n)} món chưa có thẻ`, `${num(r.n)} without a tag`)}</span></span><ChipButton w={w.slug} product={r.id} className="btn sm">{t('Ghi', 'Write')}</ChipButton></div>)}</div>
        <section className="stack s"><h2>{t('Dùng thẻ nào?', 'Which tags?')}</h2><p><b className="b">NTAG213, 215.</b> {t('Rẻ, mua ở đâu cũng có. Chạm là mở hộ chiếu. Chép lại được như mã QR nên không chứng minh hàng thật.', 'Cheap and easy to buy. A tap opens the passport. They can be copied like a QR code, so they do not prove authenticity.')}</p><p><b className="b">NTAG 424 DNA.</b> {plan.nfc ? t('Chống giả: mỗi lần chạm sinh một chữ ký mới, chép lại không dùng được.', 'Anti-copy: every tap makes a new signature, so a copy does not work.') : t('Chống giả, có trong gói Pro và Export.', 'Anti-copy, with the Pro and Export plans.')}</p></section></div>}</main>;
}
