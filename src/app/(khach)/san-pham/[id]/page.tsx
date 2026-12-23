import { indexingMetadata, workshopIndexable } from '@/lib/demo-seo';
import type { Metadata } from 'next';
import { notFound, permanentRedirect } from 'next/navigation';
import Link from 'next/link';
import { cache } from 'react';
import { and, count, eq } from 'drizzle-orm';
import { toggleFavorite } from '@/actions/buyer';
import { Answers, AskSheet } from '@/components/ask';
import { ActButton, Share } from '@/components/client';
import { Gallery } from '@/components/gallery';
import { Icon } from '@/components/icon';
import { Kin } from '@/components/kin';
import { ProductBody, ShopStrip } from '@/components/product-body';
import { Crumbs, Photo } from '@/components/ui';
import { db, favorites, passports, products } from '@/db';
import { getUser } from '@/lib/auth';
import { getF } from '@/lib/lang';
import { makerHref } from '@/lib/shop';
import { isId } from '@/lib/util';
import { catalogNfcFlags, publicSimulatorTag } from '@/lib/catalog-nfc';
type Props = { params: Promise<{ id: string }> };
const load = cache((k: string) => db.query.products.findFirst({ where: and(isId(k) ? eq(products.id, k) : eq(products.slug, k), eq(products.status, 'active')), with: { images: { orderBy: (i, { asc }) => asc(i.position) }, workshop: { with: { village: true } }, artisan: true } }));
export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const p = await load((await params).id), { c } = await getF();
  return p ? { ...indexingMetadata(workshopIndexable(p.workshop)), title: c(p.name, p.nameEn), description: c(p.summary, p.summaryEn), alternates: { canonical: `/san-pham/${p.slug ?? p.id}` }, openGraph: { title: c(p.name, p.nameEn), description: c(p.summary, p.summaryEn), images: p.images.slice(0, 1).map((i) => `/anh/${i.imageId}`) } } : {};
}
export default async function Page({ params }: Props) {
  const { c, craftName, num, t } = await getF(), { id: k } = await params, p = await load(k);
  if (!p || p.workshop.status !== 'approved') notFound();
  if (p.slug && k !== p.slug) permanentRedirect(`/san-pham/${p.slug}`);
  const u = await getUser(), w = p.workshop;
  const [[n], tagFlags, fav] = await Promise.all([db.select({ all: count(), own: count(passports.ownerId) }).from(passports).where(and(eq(passports.productId,p.id),eq(passports.workshopId,w.id),eq(passports.status,'active'))), catalogNfcFlags([p.id]), u ? db.select().from(favorites).where(and(eq(favorites.userId, u.id), eq(favorites.productId, p.id))) : []]);
  const tag=tagFlags.get(p.id), simulator=tag?.virtual?await publicSimulatorTag():null;
  const tagLabel=n.all?['QR',tag?.physical?t('Hồ sơ NFC vật lý đang bật','Enabled physical NFC record'):'',tag?.virtual?t('NFC mô phỏng (không phải chip thật)','Simulated NFC (not a physical chip)'):''].filter(Boolean).join(' · '):'';
  const name = c(p.name, p.nameEn);
  return <main className="wrap"><Crumbs items={[[t('Sản phẩm', 'Products'), '/san-pham'], [craftName(p.craft), `/san-pham?nghe=${p.craft}`], [name]]} />
    {w.demo && <div className="verdict warn" role="note"><span className="mk"><Icon n="warn" /></span><div><b>{t('Sản phẩm minh họa', 'Demonstration product')}</b>{t('Xưởng, nghệ nhân, ảnh và thông tin về món đồ này là dữ liệu minh họa, không phải hồ sơ của sản phẩm thật.', 'The workshop, artisan, images and product details are illustrative, not a record of a real product.')}</div></div>}
    <div className="pd">{p.images.length ? <Gallery ids={p.images.map((i) => i.imageId)} alt={name} /> : <div className="gl"><span className="big"><Photo craft={p.craft} /></span></div>}
      <div className="pi"><div className="stack s"><h1>{name}</h1><p className="by"><Link href={`/nha-ban/${w.slug}`}>{w.name}</Link>{w.village && <>, <Link href={`/lang-nghe/${w.village.slug}`}>{w.village.name}</Link></>}, {w.province}</p></div>{p.summary && <p className="ld">{c(p.summary, p.summaryEn)}</p>}
        <dl className="sp">{([[t('Người làm', 'Maker'), p.artisan && <Link key="m" className="link" href={makerHref(p.artisan)}>{p.artisan.name}</Link>], [t('Chất liệu', 'Materials'), c(p.materials, p.materialsEn)], [t('Kỹ thuật', 'Technique'), c(p.technique, p.techniqueEn)], [w.demo?t('Kích thước dự kiến','Estimated dimensions'):t('Kích thước', 'Dimensions'), c(p.dimensions, p.dimensionsEn)], [w.demo?t('Thời gian dự kiến','Estimated making time'):t('Thời gian làm', 'Making time'), p.makingDays ? t(`${p.makingDays} ngày`, `${p.makingDays} days`) : ''], [t('Tem', 'Tag'), tagLabel]] as [string, React.ReactNode][]).filter(([, v]) => v).map(([a, b]) => <div key={a} style={{ display: 'contents' }}><dt>{a}</dt><dd>{b}</dd></div>)}</dl>
        {(tag?.physical || tag?.virtual) && <p className="small muted" data-nfc-notice>{tag.physical&&<>{t('Hồ sơ NFC đang bật không xác nhận chip vật lý hoặc hiện vật thật; kiểm tra tem gốc của từng chiếc.','An enabled NFC record does not verify physical hardware or the object; check each piece’s original tag.')} <Link className="link" href="/huong-dan">{t('Hướng dẫn kiểm tra','Verification guide')}</Link>{' '}</>}{tag.virtual&&<>{t('Tem mô phỏng chỉ dùng thử cơ chế xác thực, không xác nhận chip thật.','A simulated tag only demonstrates the authentication flow; it is not physical-chip verification.')} <Link className="link" href={simulator?'/tem-mau#nfc':'/hoi-dap'}>{simulator?t('Xem mô phỏng của CHẠM','Try the CHẠM simulator'):t('Tìm hiểu thêm','Learn more')}</Link></>}</p>}
        <div className="acts"><AskSheet workshop={w.id} product={p.id} className="btn" trigger={t('Hỏi xưởng về món này', 'Ask about this piece')} />{u ? <ActButton action={toggleFavorite} hidden={{ id: p.id }} className="btn alt"><span style={{ color: fav.length ? 'var(--son)' : undefined, display: 'grid' }}><Icon n="heart" s={19} /></span>{fav.length ? t('Đã lưu', 'Saved') : t('Lưu', 'Save')}</ActButton> : <Link className="btn alt" href={`/dang-nhap?tiep=/san-pham/${p.slug ?? p.id}`}><Icon n="heart" s={19} />{t('Lưu', 'Save')}</Link>}<Share title={name} className="btn alt"><Icon n="share" s={19} />{t('Chia sẻ', 'Share')}</Share></div>
        {n.all>0 ? <><div className="ownl"><Icon n="pass" s={26}/><p><b>{w.demo?t('Thử nhận hồ sơ minh họa.','Try claiming an illustrative record.'):t('Đăng ký đứng tên hồ sơ.','Register the record in your name.')}</b> {t('Quét tem của đúng chiếc và nhập mã trong hộp một lần. Có thể sang tên hồ sơ sau này; đây không phải xác lập sở hữu pháp lý.', 'Scan the tag on the specific piece and enter the code from the box once. The record can be transferred later; this does not establish legal ownership.')} <Link className="link" href="/huong-dan">{t('Xem cách làm','See how')}</Link></p></div><p className="small muted">{t(`${num(n.all)} hộ chiếu đang hoạt động, ${num(n.own)} đã có người đứng tên.`, `${num(n.all)} active passport${n.all===1?'':'s'}, ${num(n.own)} registered to an owner.`)}</p></> : <p className="small muted">{t('Chưa có hộ chiếu đang hoạt động cho món này. Hỏi xưởng nếu cần.','There are no active passports for this product. Ask the workshop for details.')}</p>}</div></div>
    <ProductBody p={p} demo={w.demo} maker={p.artisan} extra={[['hoi-dap', t('Hỏi đáp', 'Questions'), <><div className="sh"><h2>{t('Khách hỏi, xưởng trả lời', 'Questions and answers')}</h2><AskSheet workshop={w.id} product={p.id} className="btn alt sm" trigger={t('Đặt câu hỏi', 'Ask a question')} /></div>{w.demo&&<p className="small muted">{t('Một số câu hỏi và câu trả lời ở đây là dữ liệu minh họa; không phải tư vấn an toàn đã được kiểm nghiệm.','Some questions and answers here are illustrative, not verified safety advice.')}</p>}<Answers workshop={w.id} product={p.id} /></>]]} shop={<ShopStrip w={w} />} more={<Kin id={p.id} shop={w} />} />
  </main>;
}
