import type { Metadata } from 'next';
import Link from 'next/link';
import { notFound } from 'next/navigation';
import { and, avg, count, desc, eq } from 'drizzle-orm';
import { addToCart, toggleFavorite } from '@/actions/buyer';
import { ActButton, Form, Qty, Share, Submit } from '@/components/client';
import { Icon } from '@/components/icon';
import { Kin } from '@/components/kin';
import { Bar, Kv, Photo, Stars } from '@/components/ui';
import { db, favorites, products, reviews } from '@/db';
import { getUser } from '@/lib/auth';

import { isId } from '@/lib/util';
import { getF } from '@/lib/lang';
export async function generateMetadata({ params }: { params: Promise<{ id: string }> }): Promise<Metadata> {
  const { id } = await params;
  const p = isId(id) ? await db.query.products.findFirst({ where: and(eq(products.id, id), eq(products.status, 'active')), columns: { name: true, summary: true }, with: { images: { limit: 1 } } }) : null;
  return p ? { title: p.name, description: p.summary, openGraph: { title: p.name, description: p.summary, images: p.images.map((i) => `/anh/${i.imageId}`) } } : {};
}
export default async function Page({ params }: { params: Promise<{ id: string }> }) {
  const { c, craftName, day, lang, money, t } = await getF();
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
  const name = c(p.name, p.nameEn), rate = Number(r.a).toLocaleString(lang === 'en' ? 'en-US' : 'vi-VN', { maximumFractionDigits: 1 });
  return <>
    <main className={`page wide ${sell ? 'hasbuy' : ''}`}><Bar title="" back="/tim"><span className="grow" />
      {u && <ActButton action={toggleFavorite} hidden={{ id }} className="ic" label={fav.length ? t('Bỏ lưu', 'Remove from saved') : t('Lưu lại', 'Save')}><span style={{ color: fav.length ? 'var(--son)' : undefined, display: 'grid' }}><Icon n="heart" /></span></ActButton>}<Share title={name} /></Bar>
      <div className="split stack">
        <div className={`gal ${p.images.length > 1 ? 'many' : ''}`}>{p.images.length ? p.images.map((i, k) => <img key={i.imageId} src={`/anh/${i.imageId}`} alt={k ? '' : name} loading={k ? 'lazy' : 'eager'} />) : <span><Photo craft={p.craft} /></span>}</div>
        <div className="stack l">
          <div className="stack s"><h1>{name}</h1><p style={{ fontSize: 21 }} className="b num">{sell ? money(p.price!) : t('Chỉ trưng bày', 'Display only')}</p>{r.n > 0 && <a href="#danh-gia" className="row small"><Stars n={Number(r.a)} /><span className="muted">{t(`${rate} từ ${r.n} đánh giá`, `${rate} from ${r.n} review${r.n > 1 ? 's' : ''}`)}</span></a>}{p.summary && <p>{c(p.summary, p.summaryEn)}</p>}{p.workshop.demo && <p className="msg info">{t('Sản phẩm mẫu để dùng thử, không giao hàng thật.', 'Sample product for trying CHẠM. It will not be delivered.')}</p>}</div>
          <div className="list"><Link href={`/co-so/${p.workshop.slug}`}><span style={{ color: 'var(--cham)' }}><Icon n="store" /></span><span className="grow"><b className="b">{p.workshop.name}</b><span className="small muted" style={{ display: 'block' }}>{p.workshop.village ? `${p.workshop.village.name}, ` : ''}{p.workshop.province}</span></span><Icon n="next" s={20} /></Link></div>
          {sell && <div className="stickybuy"><Form action={addToCart} hidden={{ id }} className="stack s">{p.stock > 0 ? (u ? <div className="row"><Qty max={Math.min(99, p.stock)} /><Submit className="btn alt sm grow" busy={t('Đang thêm…', 'Adding…')}>{t('Vào giỏ', 'Add to cart')}</Submit><Submit className="btn sm grow" name="now" value="1" busy={t('Đang mở…', 'Opening…')}>{t('Mua ngay', 'Buy now')}</Submit></div> : <Link className="btn full" href={`/dang-nhap?tiep=/san-pham/${id}`}>{t('Đăng nhập để mua', 'Sign in to buy')}</Link>) : <p className="b" style={{ textAlign: 'center', padding: 8 }}>{t('Tạm hết hàng', 'Sold out for now')}</p>}</Form></div>}
          <div className="card"><Kv rows={[[t('Nghề', 'Craft'), craftName(p.craft)], [t('Chất liệu', 'Materials'), c(p.materials, p.materialsEn)], [t('Kỹ thuật', 'Technique'), c(p.technique, p.techniqueEn)], [t('Hoa văn', 'Pattern'), c(p.pattern, p.patternEn)], [t('Nguyên liệu từ', 'Material source'), c(p.source, p.sourceEn)], ['OCOP', p.ocop ? t(`${p.ocop} sao`, `${p.ocop} stars`) : null], [t('Kích thước', 'Dimensions'), c(p.dimensions, p.dimensionsEn)], [t('Khối lượng', 'Weight'), p.weight], [t('Người làm', 'Made by'), p.artisan?.name], [t('Thời gian làm', 'Making time'), p.makingDays ? t(`${p.makingDays} ngày`, `${p.makingDays} days`) : null], [t('Còn lại', 'In stock'), sell ? t(`${p.stock} món`, `${p.stock}`) : null]]} /></div>
          {p.story && <section className="stack"><h2>{t('Câu chuyện', 'The story')}</h2><p className="pre">{c(p.story, p.storyEn)}</p></section>}
          {p.steps.length > 0 && <section className="stack"><h2>{t('Làm như thế nào', 'How it is made')}</h2><ol className="steps">{p.steps.map((s, i) => <li key={i}><div><h3>{c(s.title, p.stepsEn[i]?.title)}</h3>{s.detail && <p className="muted">{c(s.detail, p.stepsEn[i]?.detail)}</p>}</div></li>)}</ol></section>}
          {p.care && <section className="stack"><h2>{t('Bảo quản', 'Care')}</h2><p className="pre">{c(p.care, p.careEn)}</p></section>}
          <Kin id={p.id} />
          <section className="stack" id="danh-gia"><h2>{t('Đánh giá', 'Reviews')}</h2>{rs.length ? <div className="list">{rs.map((x) => <div key={x.id} className="stack s" style={{ display: 'grid' }}><div className="between"><b className="b">{x.user.name}</b><span className="small muted">{day(x.createdAt)}</span></div><Stars n={x.rating} />{x.body && <p className="pre">{x.body}</p>}</div>)}</div> : <p className="muted">{t('Chưa có đánh giá. Chỉ người đã nhận hàng mới đánh giá được.', 'No reviews yet. Only buyers who received the piece can review.')}</p>}</section>
        </div></div>
    </main></>;
}
