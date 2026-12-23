import { indexingMetadata, workshopIndexable } from '@/lib/demo-seo';
import type { Metadata } from 'next';
import Link from 'next/link';
import { notFound } from 'next/navigation';
import { cache } from 'react';
import { and, count, desc, eq } from 'drizzle-orm';
import { follow } from '@/actions/community';
import { Answers, AskSheet } from '@/components/ask';
import { ActButton, Share } from '@/components/client';
import { PhotoWall } from '@/components/gallery';
import { Icon } from '@/components/icon';
import { SpyTabs } from '@/components/site-nav';
import { Crumbs, Empty, Photo, PostCard, ProductCard } from '@/components/ui';
import { artisans, db, follows, passports, posts, products, workshops } from '@/db';
import { getUser } from '@/lib/auth';
import { getF } from '@/lib/lang';
import { makerHref, postWith } from '@/lib/shop';
type Props = { params: Promise<{ slug: string }> };
const load = cache((slug: string) => db.query.workshops.findFirst({ where: and(eq(workshops.slug, slug), eq(workshops.status, 'approved')), with: { village: true, artisans: { orderBy: artisans.createdAt } } }));
export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const w = await load((await params).slug), { c } = await getF();
  return w ? { ...indexingMetadata(workshopIndexable(w)), title: w.name, description: c(w.tagline, w.taglineEn) || c(w.about, w.aboutEn).slice(0, 160), openGraph: { title: w.name, images: w.coverId ? [`/anh/${w.coverId}`] : [] } } : {};
}
const host = (s: string) => { try { return new URL(s).hostname.replace(/^www\./, ''); } catch { return s; } };
export default async function Page({ params }: Props) {
  const f = await getF(), { c, craftName, num, t } = f, w = await load((await params).slug);
  if (!w) notFound();
  const u = await getUser();
  const [items, [{ n, own }], ps, [{ fans }], mine] = await Promise.all([
    db.query.products.findMany({ where: and(eq(products.workshopId, w.id), eq(products.status, 'active')), orderBy: desc(products.createdAt), limit: 60, with: { images: { orderBy: (i, { asc }) => asc(i.position), limit: 1 }, workshop: { columns: { name: true, province: true, demo: true } } } }),
    db.select({ n: count(), own: count(passports.ownerId) }).from(passports).where(eq(passports.workshopId, w.id)),
    db.query.posts.findMany({ where: and(eq(posts.workshopId, w.id), eq(posts.status, 'published')), orderBy: desc(posts.publishedAt), limit: 6, with: postWith }),
    db.select({ fans: count() }).from(follows).where(eq(follows.workshopId, w.id)),
    u ? db.select().from(follows).where(and(eq(follows.workshopId, w.id), eq(follows.userId, u.id))) : [],
  ]);
  const tabs: [string, string][] = [['san-pham', t('Sản phẩm', 'Products')], ['gioi-thieu', t('Về xưởng', 'About')], ...(w.artisans.length ? [['nguoi-lam', t('Người làm', 'Makers')] as [string, string]] : []), ...(w.gallery.length ? [['anh', t('Hình ảnh', 'Photos')] as [string, string]] : []), ...(ps.length ? [['bai', t('Bài viết', 'Posts')] as [string, string]] : []), ['hoi', t('Hỏi đáp', 'Questions')]];
  const founded = w.founded ? (w.founded < 0 ? t(`${-w.founded} TCN`, `${-w.founded} BC`) : String(w.founded)) : '';
  return <main><div className="sv"><Photo id={w.coverId} craft={w.craft} alt="" eager /></div><div className="wrap"><Crumbs items={[[t('Nhà bán', 'Workshops'), '/nha-ban'], [craftName(w.craft), `/nha-ban?nghe=${w.craft}`], [w.name]]} />
    {w.demo && <div className="verdict warn" role="note"><span className="mk"><Icon n="warn" /></span><div><b>{t('Xưởng minh họa', 'Demonstration workshop')}</b>{t('Hồ sơ xưởng này được dựng để thử nghiệm CHẠM. Không dùng các thông tin minh họa để liên hệ hay xác nhận một xưởng có thật.', 'This workshop profile was created to demonstrate CHẠM. Do not use its illustrative details to contact or verify a real workshop.')}</div></div>}
    <div className="sid" style={{ paddingTop: 0 }}><div className="stack s"><h1>{w.name}</h1>{w.tagline && <p className="tg">{c(w.tagline, w.taglineEn)}</p>}<p className="m"><span>{craftName(w.craft)}</span>{w.village && <Link className="link" href={`/lang-nghe/${w.village.slug}`}>{t('Làng', 'Village of')} {w.village.name}</Link>}<span>{w.province}</span><Link className="link" href="/hoi-dap#xac-minh">{t('Đã xác minh', 'Verified')}</Link></p></div>
      <div className="acts">{u ? <ActButton action={follow} hidden={{ id: w.id }} className={mine.length ? 'btn alt' : 'btn'}>{mine.length ? t('Đang theo dõi', 'Following') : t('Theo dõi', 'Follow')}</ActButton> : <Link className="btn" href={`/dang-nhap?tiep=/nha-ban/${w.slug}`}>{t('Theo dõi', 'Follow')}</Link>}<AskSheet workshop={w.id} className="btn alt" trigger={t('Hỏi xưởng', 'Ask')} /><Share title={w.name} className="btn alt"><Icon n="share" s={18} />{t('Chia sẻ', 'Share')}</Share></div></div>
    {items.length > 0 && <div className="nums" style={{ marginTop: 14 }}>{([[items.length, t('sản phẩm', items.length > 1 ? 'products' : 'product')], [n, t('món đã có hộ chiếu', 'pieces with passports')], [own, t('món đã có chủ', 'pieces owned')], [fans || w.artisans.length, fans ? t('người theo dõi', fans > 1 ? 'followers' : 'follower') : t('người làm nghề', w.artisans.length > 1 ? 'makers' : 'maker')]] as [number, string][]).filter(([x]) => x > 0).map(([x, l]) => <div key={l}><b>{num(x)}</b><span>{l}</span></div>)}</div>}
    <SpyTabs label={t('Các phần', 'Sections')} items={tabs} />
    <div className="pdx" style={{ paddingBottom: 0 }}><section id="san-pham"><h2>{t('Sản phẩm của xưởng', 'Products')}</h2>{items.length ? <div className={`pgrid ${items.length % 5 === 0 ? 'five' : ''}`}>{items.map((p) => <ProductCard key={p.id} p={p} own />)}</div> : <Empty title={t('Chưa đăng sản phẩm', 'No products yet')} />}</section></div>
    <div className="pdw"><div className="pdx"><section id="gioi-thieu"><h2>{t('Về xưởng', 'About the workshop')}</h2>{w.about ? <div className="read">{c(w.about, w.aboutEn)}</div> : <p className="muted">{t('Xưởng chưa viết phần giới thiệu.', 'The workshop has not written an introduction yet.')}</p>}
        {(founded || w.heritage) && <dl className="sp" style={{ maxWidth: '46em' }}>{founded && <><dt>{t('Xưởng mở từ', 'Workshop since')}</dt><dd>{founded}</dd></>}{w.heritage && <><dt>{t('Nghề có từ', 'Craft dates from')}</dt><dd>{c(w.heritage, w.heritageEn)}</dd></>}</dl>}
        {w.timeline.length > 0 && <><h3 style={{ marginTop: 10 }}>{t('Các mốc của xưởng', 'Milestones')}</h3><ul className="tl">{w.timeline.map((m, i) => <li key={i}><b>{m.year}</b><span>{c(m.vi, m.en)}</span></li>)}</ul></>}</section>
      {w.artisans.length > 0 && <section id="nguoi-lam"><h2>{t('Người làm nghề', 'The makers')}</h2><div className="stack">{w.artisans.map((a) => <div key={a.id} className="mkr"><span className="fa">{a.imageId ? <img src={`/anh/${a.imageId}`} alt="" /> : a.name.trim().split(' ').at(-1)![0]}</span><b><Link href={makerHref(a)}>{a.name}</Link></b>{a.title && <span className="m">{c(a.title, a.titleEn)}{a.birthYear ? t(`, sinh năm ${a.birthYear}`, `, born ${a.birthYear}`) : ''}</span>}{a.bio && <p>{c(a.bio, a.bioEn)}</p>}</div>)}</div></section>}
      {w.gallery.length > 0 && <section id="anh"><h2>{t('Hình ảnh', 'Photos')}</h2><PhotoWall ids={w.gallery} /></section>}
      {ps.length > 0 && <section id="bai"><h2>{t('Bài viết của xưởng', 'From the workshop')}</h2><div className="agrid duo2">{ps.map((p) => <PostCard key={p.id} p={p} />)}</div></section>}
      <section id="hoi"><div className="sh"><h2>{t('Khách hỏi, xưởng trả lời', 'Questions and answers')}</h2><AskSheet workshop={w.id} className="btn alt sm" trigger={t('Đặt câu hỏi', 'Ask a question')} /></div><Answers workshop={w.id} /></section></div>
      <aside className="pda"><div id="ghe-tham" className="vc"><h2>{t('Ghé thăm và liên hệ', 'Visit and contact')}</h2><dl className="sp"><dt>{t('Địa chỉ', 'Address')}</dt><dd>{w.address}, {w.province}. {!w.demo && <a className="link" target="_blank" rel="noreferrer" href={`https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(`${w.address}, ${w.province}`)}`}>{t('Xem bản đồ', 'Map')}</a>}</dd>{w.hours && <><dt>{t('Giờ mở cửa', 'Hours')}</dt><dd>{c(w.hours, w.hoursEn)}</dd></>}{!w.demo && <><dt>{t('Điện thoại', 'Phone')}</dt><dd><a className="link" href={`tel:${w.phone}`}>{w.phone}</a></dd></>}{w.website && <><dt>Website</dt><dd><a className="link" href={w.website} target="_blank" rel="noreferrer nofollow">{host(w.website)}</a></dd></>}{w.facebook && <><dt>Facebook</dt><dd><a className="link" href={w.facebook} target="_blank" rel="noreferrer nofollow">{t('Trang Facebook', 'Facebook page')}</a></dd></>}</dl>
        {w.demo && <p className="note">{t('Chỉ gửi câu hỏi hoặc đặt lịch thử. Đây không phải địa chỉ hay xưởng thật.', 'Questions and visit requests are for testing only. This is not a real workshop or address.')}</p>}{w.visits && w.visitNote && <p className="note">{c(w.visitNote, w.visitNoteEn)}</p>}<div className="acts">{w.visits && <AskSheet workshop={w.id} kind="visit" className="btn" trigger={t('Đặt lịch thăm xưởng', 'Plan a visit')} />}<AskSheet workshop={w.id} kind="wholesale" className="btn alt" trigger={t('Hỏi mua số lượng lớn', 'Wholesale request')} /></div></div></aside></div></div></main>;
}
