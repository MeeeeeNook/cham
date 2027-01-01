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
      : <div className="stack l"><div className="chipl">{rows.map((r) => <div key={r.id}><Thumb id={r.img} craft={r.craft} /><span className="grow"><b className="b">{r.name}</b><span className="small muted" style={{ display: 'block' }}>{t(`${num(r.n)} món chưa có thẻ`, `${num(r.n)} without a tag`)}</span></span><ChipButton w={w.slug} product={r.id} className="btn sm">{t('Ghi', 'Write')}</ChipButton></div>)}</div>
        <details className="fold"><summary>{t('Thẻ nào an toàn?', 'Which tags are safe?')}</summary><dl className="safe">{([['NTAG 424 DNA', t('Chống giả. Chép lại không dùng được.', 'Anti-copy. A copy does not work.') + (plan.nfc ? '' : t(' Cần gói Pro hoặc Export.', ' Needs the Pro or Export plan.'))], ['NTAG213, 215, 216', t('Chép lại được. Có mật khẩu nên không ai ghi đè.', 'Can be copied. A password stops overwriting.')], ['MIFARE Classic', t('Dễ chép, dễ ghi đè. iPhone không đọc được.', 'Easy to copy and overwrite. iPhones cannot read it.')], [t('Thẻ NFC khác', 'Other NFC tags'), t('Chép lại và ghi đè được.', 'Can be copied and overwritten.')]]).map(([a, x]) => <div key={a}><dt>{a}</dt><dd>{x}</dd></div>)}</dl></details></div>}</main>;
}
