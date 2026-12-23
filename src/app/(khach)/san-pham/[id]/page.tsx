import type { Metadata } from 'next';
import Link from 'next/link';
import { notFound } from 'next/navigation';
import { and, avg, count, desc, eq } from 'drizzle-orm';
import { addToCart, toggleFavorite } from '@/actions/buyer';
import { ActButton, Form, Qty, Share, Submit } from '@/components/client';
import { Icon } from '@/components/icon';
import { Bar, Kv, Photo, Stars } from '@/components/ui';
import { db, favorites, products, reviews } from '@/db';
import { getUser } from '@/lib/auth';
import { craftName, day, money } from '@/lib/format';
import { isId } from '@/lib/util';
export async function generateMetadata({ params }: { params: Promise<{ id: string }> }): Promise<Metadata> {
  const { id } = await params;
  const p = isId(id) ? await db.query.products.findFirst({ where: and(eq(products.id, id), eq(products.status, 'active')), columns: { name: true, summary: true }, with: { images: { limit: 1 } } }) : null;
  return p ? { title: p.name, description: p.summary, openGraph: { title: p.name, description: p.summary, images: p.images.map((i) => `/anh/${i.imageId}`) } } : {};
}
export default async function Page({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const p = isId(id) ? await db.query.products.findFirst({ where: and(eq(products.id, id), eq(products.status, 'active')), with: { images: { orderBy: (i, { asc }) => asc(i.position) }, workshop: { with: { village: true } }, artisan: true } }) : null;
  if (!p || p.workshop.status !== 'approved') notFound();
  const u = await getUser();
  const [[r], rs, fav] = await Promise.all([
    db.select({ n: count(), a: avg(reviews.rating) }).from(reviews).where(eq(reviews.productId, id)),
    db.query.reviews.findMany({ where: eq(reviews.productId, id), orderBy: desc(reviews.createdAt), limit: 10, with: { user: { columns: { name: true } } } }),
    u ? db.select().from(favorites).where(and(eq(favorites.userId, u.id), eq(favorites.productId, id))) : [],
  ]);
  const sell = p.forSale && p.price != null;
  return <>
    <main className={`page wide ${sell ? 'hasbuy' : ''}`}><Bar title="" back="/tim"><span className="grow" />
      {u && <ActButton action={toggleFavorite} hidden={{ id }} className="ic" label={fav.length ? 'Bỏ lưu' : 'Lưu lại'}><span style={{ color: fav.length ? 'var(--son)' : undefined, display: 'grid' }}><Icon n="heart" /></span></ActButton>}<Share title={p.name} /></Bar>
      <div className="split stack">
        <div className={`gal ${p.images.length > 1 ? 'many' : ''}`}>{p.images.length ? p.images.map((i, k) => <img key={i.imageId} src={`/anh/${i.imageId}`} alt={k ? '' : p.name} loading={k ? 'lazy' : 'eager'} />) : <span><Photo craft={p.craft} /></span>}</div>
        <div className="stack l">
          <div className="stack s"><h1>{p.name}</h1><p style={{ fontSize: 21 }} className="b num">{sell ? money(p.price!) : 'Chỉ trưng bày'}</p>{r.n > 0 && <a href="#danh-gia" className="row small"><Stars n={Number(r.a)} /><span className="muted">{Number(r.a).toLocaleString('vi-VN', { maximumFractionDigits: 1 })} từ {r.n} đánh giá</span></a>}{p.summary && <p>{p.summary}</p>}{p.workshop.demo && <p className="msg info">Sản phẩm mẫu để dùng thử, không giao hàng thật.</p>}</div>
          <div className="list"><Link href={`/co-so/${p.workshop.slug}`}><span style={{ color: 'var(--cham)' }}><Icon n="store" /></span><span className="grow"><b className="b">{p.workshop.name}</b><span className="small muted" style={{ display: 'block' }}>{p.workshop.village ? `${p.workshop.village.name}, ` : ''}{p.workshop.province}</span></span><Icon n="next" s={20} /></Link></div>
          {sell && <div className="stickybuy"><Form action={addToCart} hidden={{ id }} className="stack s">{p.stock > 0 ? (u ? <div className="row"><Qty max={Math.min(99, p.stock)} /><Submit className="btn alt sm grow" busy="Đang thêm…">Vào giỏ</Submit><Submit className="btn sm grow" name="now" value="1" busy="Đang mở…">Mua ngay</Submit></div> : <Link className="btn full" href={`/dang-nhap?tiep=/san-pham/${id}`}>Đăng nhập để mua</Link>) : <p className="b" style={{ textAlign: 'center', padding: 8 }}>Tạm hết hàng</p>}</Form></div>}
          <div className="card"><Kv rows={[['Nghề', craftName(p.craft)], ['Chất liệu', p.materials], ['Kỹ thuật', p.technique], ['Kích thước', p.dimensions], ['Khối lượng', p.weight], ['Người làm', p.artisan?.name], ['Thời gian làm', p.makingDays ? `${p.makingDays} ngày` : null], ['Còn lại', sell ? `${p.stock} món` : null]]} /></div>
          {p.story && <section className="stack"><h2>Câu chuyện</h2><p className="pre">{p.story}</p></section>}
          {p.steps.length > 0 && <section className="stack"><h2>Làm như thế nào</h2><ol className="steps">{p.steps.map((s, i) => <li key={i}><div><h3>{s.title}</h3>{s.detail && <p className="muted">{s.detail}</p>}</div></li>)}</ol></section>}
          {p.care && <section className="stack"><h2>Bảo quản</h2><p className="pre">{p.care}</p></section>}
          <section className="stack" id="danh-gia"><h2>Đánh giá</h2>{rs.length ? <div className="list">{rs.map((x) => <div key={x.id} className="stack s" style={{ display: 'grid' }}><div className="between"><b className="b">{x.user.name}</b><span className="small muted">{day(x.createdAt)}</span></div><Stars n={x.rating} />{x.body && <p className="pre">{x.body}</p>}</div>)}</div> : <p className="muted">Chưa có đánh giá. Chỉ người đã nhận hàng mới đánh giá được.</p>}</section>
        </div></div>
    </main></>;
}
