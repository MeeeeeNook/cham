import Link from 'next/link';
import { and, desc, eq } from 'drizzle-orm';
import { Bar, Empty, ProductCard } from '@/components/ui';
import { db, favorites } from '@/db';
import { pageUser } from '@/lib/auth';
export const metadata = { title: 'Đã lưu' };
export default async function Page() {
  const u = await pageUser('/yeu-thich');
  const fs = (await db.query.favorites.findMany({ where: and(eq(favorites.userId, u.id)), orderBy: desc(favorites.createdAt), limit: 100, with: { product: { with: { images: { orderBy: (i, { asc }) => asc(i.position), limit: 1 }, workshop: true } } } })).filter((f) => f.product.status === 'active' && f.product.workshop.status === 'approved');
  return <main className="page wide"><Bar title="Đã lưu" back="/tai-khoan" />{fs.length ? <div className="grid">{fs.map((f) => <ProductCard key={f.productId} p={f.product} />)}</div> : <Empty title="Chưa lưu món nào" text="Bấm hình trái tim ở trang sản phẩm để lưu lại." craft="non"><Link className="btn" href="/tim">Xem sản phẩm</Link></Empty>}</main>;
}
