import { StockScan } from '@/components/stock-scan';
import { pageWorkshop } from '@/lib/auth';
import { getF, meta } from '@/lib/lang';
import { one, type SP } from '@/lib/query';
import { places, WHY } from '@/lib/stock';
export const generateMetadata = meta('Quét', 'Scan');
export default async function Page({ params, searchParams }: { params: Promise<{ slug: string }>; searchParams: SP }) {
  const { lang } = await getF(), { workshop: w } = await pageWorkshop((await params).slug), v = one((await searchParams).viec), mode = v === 'nhap' || v === 'xuat' || v === 'kiem' ? v : 'xem';
  return <StockScan key={mode} w={w.slug} mode={mode} why={Object.fromEntries(Object.entries(WHY).map(([k, x]) => [k, x[lang === 'en' ? 1 : 0]]))} places={(await places(w.id)).map((x) => x.place)} />;
}