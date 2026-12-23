import type { Metadata } from 'next';
import { notFound, permanentRedirect } from 'next/navigation';
import Link from 'next/link';
import { cache } from 'react';
import { and, count, eq, isNotNull } from 'drizzle-orm';
import { toggleFavorite } from '@/actions/buyer';
import { Answers, AskSheet } from '@/components/ask';
import { ActButton, Share } from '@/components/client';
import { Gallery } from '@/components/gallery';
import { Icon } from '@/components/icon';
import { Kin } from '@/components/kin';
import { ProductBody, ShopStrip } from '@/components/product-body';
import { Crumbs, Photo } from '@/components/ui';
import { db, favorites, nfcTags, passports, products } from '@/db';
import { getUser } from '@/lib/auth';
import { getF } from '@/lib/lang';
import { makerHref } from '@/lib/shop';
import { isId } from '@/lib/util';
type Props = { params: Promise<{ id: string }> };
const load = cache((k: string) => db.query.products.findFirst({ where: and(isId(k) ? eq(products.id, k) : eq(products.slug, k), eq(products.status, 'active')), with: { images: { orderBy: (i, { asc }) => asc(i.position) }, workshop: { with: { village: true } }, artisan: true } }));
export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const p = await load((await params).id), { c } = await getF();
  return p ? { title: c(p.name, p.nameEn), description: c(p.summary, p.summaryEn), alternates: { canonical: `/san-pham/${p.slug ?? p.id}` }, openGraph: { title: c(p.name, p.nameEn), description: c(p.summary, p.summaryEn), images: p.images.slice(0, 1).map((i) => `/anh/${i.imageId}`) } } : {};
}
export default async function Page({ params }: Props) {
  const { c, craftName, num, t } = await getF(), { id: k } = await params, p = await load(k);
  if (!p || p.workshop.status !== 'approved') notFound();
  if (p.slug && k !== p.slug) permanentRedirect(`/san-pham/${p.slug}`);
  const u = await getUser(), w = p.workshop;
  const [[n], [nfc], fav] = await Promise.all([db.select({ all: count(), own: count(passports.ownerId) }).from(passports).where(eq(passports.productId, p.id)), db.select({ n: count() }).from(nfcTags).innerJoin(passports, eq(passports.id, nfcTags.passportId)).where(and(eq(passports.productId, p.id), isNotNull(nfcTags.passportId))), u ? db.select().from(favorites).where(and(eq(favorites.userId, u.id), eq(favorites.productId, p.id))) : []]);
  const name = c(p.name, p.nameEn);
  return <main className="wrap"><Crumbs items={[[t('Sản phẩm', 'Products'), '/san-pham'], [craftName(p.craft), `/san-pham?nghe=${p.craft}`], [name]]} />
    {w.demo && <div className="verdict warn" role="note"><span className="mk"><Icon n="warn" /></span><div><b>{t('Sản phẩm minh họa', 'Demonstration product')}</b>{t('Xưởng, nghệ nhân, ảnh và thông tin về món đồ này là dữ liệu minh họa, không phải hồ sơ của sản phẩm thật.', 'The workshop, artisan, images and product details are illustrative, not a record of a real product.')}</div></div>}
    <div className="pd">{p.images.length ? <Gallery ids={p.images.map((i) => i.imageId)} alt={name} /> : <div className="gl"><span className="big"><Photo craft={p.craft} /></span></div>}
      <div className="pi"><div className="stack s"><h1>{name}</h1><p className="by"><Link href={`/nha-ban/${w.slug}`}>{w.name}</Link>{w.village && <>, <Link href={`/lang-nghe/${w.village.slug}`}>{w.village.name}</Link></>}, {w.province}</p></div>{p.summary && <p className="ld">{c(p.summary, p.summaryEn)}</p>}
        <dl className="sp">{([[t('Người làm', 'Maker'), p.artisan && <Link key="m" className="link" href={makerHref(p.artisan)}>{p.artisan.name}</Link>], [t('Chất liệu', 'Materials'), c(p.materials, p.materialsEn)], [t('Kỹ thuật', 'Technique'), c(p.technique, p.techniqueEn)], [t('Kích thước', 'Dimensions'), c(p.dimensions, p.dimensionsEn)], [t('Thời gian làm', 'Making time'), p.makingDays ? t(`${p.makingDays} ngày`, `${p.makingDays} days`) : ''], [t('Tem', 'Tag'), nfc.n ? t('QR và NFC', 'QR and NFC') : n.all ? 'QR' : '']] as [string, React.ReactNode][]).filter(([, v]) => v).map(([a, b]) => <div key={a} style={{ display: 'contents' }}><dt>{a}</dt><dd>{b}</dd></div>)}</dl>
        <div className="acts"><AskSheet workshop={w.id} product={p.id} className="btn" trigger={t('Hỏi xưởng về món này', 'Ask about this piece')} />{u ? <ActButton action={toggleFavorite} hidden={{ id: p.id }} className="btn alt"><span style={{ color: fav.length ? 'var(--son)' : undefined, display: 'grid' }}><Icon n="heart" s={19} /></span>{fav.length ? t('Đã lưu', 'Saved') : t('Lưu', 'Save')}</ActButton> : <Link className="btn alt" href={`/dang-nhap?tiep=/san-pham/${p.slug ?? p.id}`}><Icon n="heart" s={19} />{t('Lưu', 'Save')}</Link>}<Share title={name} className="btn alt"><Icon n="share" s={19} />{t('Chia sẻ', 'Share')}</Share></div>
        <div className="ownl"><Icon n="pass" s={26} /><p><b>{t('Mua về, món đồ đứng tên bạn.', 'Once you buy it, the piece is in your name.')}</b> {t('Quét tem, nhập mã trong hộp một lần. Sau này tặng hay bán lại đều sang tên được, kể cả khi đã vứt hộp.', 'Scan the tag and enter the code from the box once. You can pass it on later when you give or resell it, even without the box.')} <Link className="link" href="/huong-dan">{t('Xem cách làm', 'See how')}</Link></p></div>
        {n.all > 0 && <p className="small muted">{t(`${num(n.all)} chiếc đã có hộ chiếu riêng, ${num(n.own)} chiếc đã có chủ. Quét tem trên món đồ để biết đó là chiếc số mấy.`, `${num(n.all)} pieces have their own passport and ${num(n.own)} ${n.own === 1 ? 'has' : 'have'} an owner. Scan the tag to see which number yours is.`)}</p>}</div></div>
    <ProductBody p={p} maker={p.artisan} extra={[['hoi-dap', t('Hỏi đáp', 'Questions'), <><div className="sh"><h2>{t('Khách hỏi, xưởng trả lời', 'Questions and answers')}</h2><AskSheet workshop={w.id} product={p.id} className="btn alt sm" trigger={t('Đặt câu hỏi', 'Ask a question')} /></div><Answers workshop={w.id} product={p.id} /></>]]} shop={<ShopStrip w={w} />} more={<Kin id={p.id} shop={w} />} />
  </main>;
}
