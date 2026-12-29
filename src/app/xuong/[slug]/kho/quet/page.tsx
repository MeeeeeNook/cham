import Link from 'next/link';
import { StockScan } from '@/components/stock-scan';
import { Bar } from '@/components/ui';
import { pageWorkshop } from '@/lib/auth';
import { getF, meta } from '@/lib/lang';
import { one, type SP } from '@/lib/query';
import { places, WHY } from '@/lib/stock';
export const generateMetadata = meta('Quét', 'Scan');
export default async function Page({ params, searchParams }: { params: Promise<{ slug: string }>; searchParams: SP }) {
  const { t, lang } = await getF(), { workshop: w } = await pageWorkshop((await params).slug), v = one((await searchParams).viec), mode = v === 'nhap' || v === 'xuat' || v === 'kiem' ? v : 'xem';
  const M = [['xem', t('Xem', 'Open')], ['nhap', t('Nhập', 'Store')], ['xuat', t('Xuất', 'Out')], ['kiem', t('Kiểm', 'Count')]] as const;
  return <main className="page"><Bar title={t('Quét tem', 'Scan')} back={`/xuong/${w.slug}/kho`} /><div className="stack"><nav className="seg4" aria-label={t('Việc cần làm', 'What to do')}>{M.map(([k, n]) => <Link key={k} href={`?viec=${k}`} replace scroll={false} aria-current={k === mode ? 'page' : undefined}>{n}</Link>)}</nav>
    <StockScan key={mode} w={w.slug} mode={mode} why={Object.fromEntries(Object.entries(WHY).map(([k, x]) => [k, x[lang === 'en' ? 1 : 0]]))} places={(await places(w.id)).map((x) => x.place)} /></div></main>;
}
