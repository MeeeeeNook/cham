import Link from 'next/link';
import { notFound } from 'next/navigation';
import { Empty, ProductCard } from '@/components/ui';
import styles from '@/components/collections.module.css';
import { sharedCollection } from '@/lib/collection-view';
import { getF, meta } from '@/lib/lang';
export const dynamic = 'force-dynamic';
// Shared links are intentionally unlisted, not public search results. Don't put user-entered names in metadata.
export const generateMetadata = meta('Bộ sưu tập được chia sẻ', 'Shared collection', { robots: { index: false, follow: false }, referrer: 'no-referrer' });
export default async function Page({ params }: { params: Promise<{ token: string }> }) {
  const { t } = await getF(), col = await sharedCollection((await params).token);
  if (!col) notFound();
  return <main className="wrap"><header className="head">
    <span className={styles.tag}>{t('Bộ sưu tập được chia sẻ', 'Shared collection')}</span>
    <h1 className={styles.heading}>{col.name}</h1>
    <p>{t('Một tuyển tập món đồ thủ công được lưu trên CHẠM.', 'A selection of handcrafted pieces saved on CHẠM.')}</p>
  </header><section className={styles.section} aria-label={t('Các món được chia sẻ', 'Shared pieces')}>
    {col.items.length ? <div className="pgrid">{col.items.map(p => <ProductCard key={p.id} p={p}/>)}</div> : <Empty title={t('Chưa có món nào đang hiển thị', 'No available pieces yet')} craft="khac" />}
    <Link className="btn alt" href="/san-pham">{t('Khám phá thêm sản phẩm', 'Explore more products')}</Link>
  </section></main>;
}
