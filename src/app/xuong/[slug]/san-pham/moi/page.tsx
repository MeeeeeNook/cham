import { eq } from 'drizzle-orm';
import { ProductForm } from '@/components/product-form';
import { Bar } from '@/components/ui';
import { artisans, db } from '@/db';
import { pageWorkshop } from '@/lib/auth';
export const metadata = { title: 'Thêm sản phẩm' };
export default async function Page({ params }: { params: Promise<{ slug: string }> }) {
  const { workshop: w } = await pageWorkshop((await params).slug);
  return <main className="page wide"><Bar title="Thêm sản phẩm" back={`/xuong/${w.slug}/san-pham`} /><ProductForm w={w.slug} craft={w.craft} artisans={await db.select({ id: artisans.id, name: artisans.name }).from(artisans).where(eq(artisans.workshopId, w.id))} /></main>;
}
