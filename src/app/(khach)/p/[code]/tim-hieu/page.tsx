import type { Metadata } from 'next';
import Link from 'next/link';
import { notFound } from 'next/navigation';
import { eq } from 'drizzle-orm';
import { Share } from '@/components/client';
import { Gallery } from '@/components/gallery';
import { Icon } from '@/components/icon';
import { Kin } from '@/components/kin';
import { ProductBody, ShopStrip, specRows } from '@/components/product-body';
import { artisans, db, products } from '@/db';
import { T } from '@/lib/i18n';
import { getF } from '@/lib/lang';
import { planOf } from '@/lib/passport';
import { findPassport } from '@/lib/passport-view';
import { creditsOf } from '@/lib/shop';

type Props = { params: Promise<{ code: string }> };
export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const p = await findPassport((await params).code), { c } = await getF();
  return { title: p ? c(p.snapshot.product.name, p.snapshot.product.nameEn) : undefined, robots: { index: false } };
}
/** Phần đọc thêm của một món: ảnh, câu chuyện, cách làm, hành trình. Trang xác thực chỉ dẫn tới đây khi khách muốn. */
export default async function Page({ params }: Props) {
  const p = await findPassport((await params).code), { t, c, en, when } = await getF();
  if (!p) notFound();
  const L = T[en ? 'en' : 'vi'], s = p.snapshot, sp = s.product, name = c(sp.name, sp.nameEn);
  const [[live], plan] = await Promise.all([db.select({ slug: products.slug, birth: artisans.birthYear, bio: artisans.bio, bioEn: artisans.bioEn, img: artisans.imageId, aid: artisans.id, name: artisans.name }).from(products).leftJoin(artisans, eq(artisans.id, products.artisanId)).where(eq(products.id, p.productId)), planOf(p.workshopId)]);
  const same = live?.name === s.artisan?.name, data = plan.sub?.plan === 'export';
  return <main>
      <div className="wrap"><p style={{ paddingTop: 14 }}><Link className="link" href={`/p/${p.code}`}>{t('Về trang xác thực', 'Back to the check')}</Link></p>
        <div className="pd" style={{ paddingTop: 14 }}><Gallery ids={sp.images} alt={name} credits={await creditsOf(sp.images)} /><div className="pi"><h1>{name}</h1><p className="by">{p.workshop.status === 'approved' ? <Link href={`/nha-ban/${p.workshop.slug}`}>{s.workshop.name}</Link> : s.workshop.name}, {s.workshop.address}, {s.workshop.province}</p>{sp.summary && <p className="ld">{c(sp.summary, sp.summaryEn)}</p>}<dl className="sp">{(await specRows(sp)).map(([a, b]) => <div key={a} style={{ display: 'contents' }}><dt>{a}</dt><dd>{b}</dd></div>)}</dl><div className="acts"><Share title={name} path={`/p/${p.code}?s=1`} className="btn alt"><Icon n="share" s={18} />{t('Chia sẻ', 'Share')}</Share>{p.product.status === 'active' && p.workshop.status === 'approved' && <Link className="btn alt" href={`/san-pham/${live?.slug ?? p.product.id}`}>{t('Xem trang sản phẩm', 'See the product page')}</Link>}{data && <a className="btn alt" href={`/p/${p.code}/du-lieu`}>{t('Dữ liệu cho nhà nhập khẩu', 'Data for importers')}</a>}</div></div></div>
        <ProductBody p={sp} maker={s.artisan ? { ...s.artisan, ...(same ? { birthYear: live?.birth, bio: live?.bio ?? '', bioEn: live?.bioEn ?? '', imageId: live?.img, id: live?.aid ?? undefined } : {}) } : null} extra={[['hanh-trinh', t('Hành trình', 'Journey'), <><h2>{t('Hành trình của chiếc này', 'The journey of this piece')}</h2><ol className="trail">{p.events.map((e) => <li key={e.id}><div><b className="b">{L[e.type]}</b><p className="small muted">{when(e.at)}{e.detail && !(en && e.type !== 'recalled') && !(p.status === 'recalled' && e.type === 'recalled') ? `. ${e.detail}` : ''}</p></div></li>)}</ol><details className="fold" style={{ maxWidth: '46em', background: 'var(--bg)' }}><summary>{t('Dấu vân tay hồ sơ', 'Record fingerprint')}</summary><div className="stack s"><p className="small muted">{t('Sửa bất kỳ chữ nào sau khi cấp thì dãy này sẽ khác. Trang tự kiểm tra mỗi lần mở.', 'Any change to the record after issue gives a different code. This page checks it every time.')}</p><p className="hash">{p.snapshotHash}</p></div></details><p><Link className="link small" href={`/bao-cao?ma=${p.code}`}>{t('Báo món đồ đáng ngờ', 'Report a problem')}</Link></p></>]]} shop={p.workshop.status === 'approved' ? <ShopStrip w={p.workshop} /> : undefined} more={<Kin id={p.product.id} shop={p.workshop} />} /></div>
  </main>;
}
