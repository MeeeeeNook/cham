import Link from 'next/link';
import { cookies } from 'next/headers';
import { redirect } from 'next/navigation';
import { and, desc, eq, inArray, sql } from 'drizzle-orm';
import { LangSwitch } from '@/components/lang';
import { Icon, Seal } from '@/components/icon';
import { Photo, ProductCard } from '@/components/ui';
import { db, products, villages, workshops } from '@/db';
import { getUser } from '@/lib/auth';
import { getF, meta } from '@/lib/lang';
import { live } from '@/lib/query';

export const generateMetadata = meta('Khám phá', 'Explore');
export default async function Page() {
  const { t, c, craftName, crafts } = await getF();
  // Lần đầu mở ứng dụng thì qua màn chào. Người quét tem vào thẳng hộ chiếu, không bị chặn.
  if (!(await cookies()).has('cham_ob') && !(await getUser())) redirect('/bat-dau');
  const [u, items, vs, have] = await Promise.all([
    getUser(),
    // Món kể quy trình đầy đủ đứng trước.
    db.query.products.findMany({ where: and(eq(products.status, 'active'), inArray(products.workshopId, live())), orderBy: [sql`jsonb_array_length(${products.steps}) > 0 desc`, desc(products.createdAt)], limit: 13, with: { images: { orderBy: (i, { asc }) => asc(i.position), limit: 1 }, workshop: { with: { village: true } }, artisan: true } }),
    db.query.villages.findMany({ orderBy: villages.name, limit: 40, with: { workshops: { where: eq(workshops.status, 'approved'), columns: { id: true } } } }),
    db.selectDistinct({ k: products.craft }).from(products).where(and(eq(products.status, 'active'), inArray(products.workshopId, live()))),
  ]);
  const [lead, ...rest] = items, on = vs.filter((v) => v.workshops.length).slice(0, 6), ks = have.map((h) => h.k);
  return <main className="page wide stack l">
    <div className="row" style={{ paddingTop: 'calc(var(--sat) + 12px)' }}><Link href="/" className="logo"><Seal />CHẠM</Link><span className="grow" /><LangSwitch />{u ? <Link className="ic" href="/thong-bao" aria-label={t('Thông báo', 'Notifications')}><Icon n="bell" /></Link> : <Link className="btn sm" href="/dang-nhap">{t('Đăng nhập', 'Sign in')}</Link>}</div>
    <div className="stack"><h1>{t('Đồ thủ công và người làm ra chúng', 'Handmade pieces and their makers')}</h1>
      <form action="/tim" role="search" className="inwrap"><input className="in" type="search" name="q" placeholder={t('Tìm bình gốm, khăn lụa, tên xưởng', 'Search vases, silk scarves, workshops')} aria-label={t('Tìm', 'Search')} enterKeyHint="search" style={{ paddingRight: 52 }} /><button className="ic" aria-label={t('Tìm', 'Search')}><Icon n="search" s={22} /></button></form>
      {ks.length > 1 && <nav aria-label={t('Theo nghề', 'By craft')}><div className="chips">{Object.entries(crafts).filter(([k]) => ks.includes(k)).map(([k, v]) => <Link key={k} className="chip" href={`/tim?nghe=${k}`}>{v}</Link>)}</div></nav>}</div>
    {lead ? <><Link className="lead1" href={`/san-pham/${lead.id}`}><span className="im"><Photo id={lead.images[0]?.imageId} craft={lead.craft} alt="" eager /></span><span className="tx"><h2>{c(lead.name, lead.nameEn)}</h2><span>{c(lead.summary, lead.summaryEn)}</span><span className="muted">{[lead.artisan?.name, lead.workshop.name, lead.workshop.village?.name].filter(Boolean).join(', ')}{lead.workshop.demo ? t(' (mẫu)', ' (sample)') : ''}</span><span className="btn alt">{lead.steps.length ? t(`Xem ${lead.steps.length} công đoạn làm ra nó`, `See the ${lead.steps.length} steps behind it`) : t('Xem chi tiết', 'See details')}</span></span></Link>
      {rest.length > 0 && <section className="stack"><div className="between"><h2>{t('Mới đăng', 'Recently added')}</h2><Link className="link small" href="/tim">{t('Xem tất cả', 'See all')}</Link></div><div className="grid">{rest.map((p) => <ProductCard key={p.id} p={p} />)}</div></section>}</>
      : <div className="card stack"><p>{t('Chưa có sản phẩm nào được đăng. Nếu bạn làm nghề, hãy là cơ sở đầu tiên.', 'Nothing here yet. If you make crafts, be the first workshop.')}</p><Link className="btn" href="/xuong">{t('Mở cơ sở trên CHẠM', 'Open a workshop on CHẠM')}</Link></div>}
    {on.length > 0 && <section className="stack"><div className="between"><h2>{t('Làng nghề đang có mặt', 'Villages on CHẠM')}</h2><Link className="link small" href="/lang-nghe">{t('Xem tất cả', 'See all')}</Link></div><div className="list cols">{on.map((v) => <Link key={v.id} href={`/lang-nghe/${v.slug}`}><span className="grow"><b className="b">{v.name}</b><span className="small muted" style={{ display: 'block' }}>{craftName(v.craft)}, {v.province}</span></span><Icon n="next" s={20} /></Link>)}</div></section>}
    <section className="card stack"><h2>{t('Thấy một món mà không có tem?', 'Found a piece with no tag?')}</h2><p className="muted">{t('Chụp món đồ, AI gợi ý đó là gì và nên hỏi người bán điều gì.', 'Take a photo. The AI suggests what it is and what to ask the seller.')}</p><Link className="btn alt" style={{ justifySelf: 'start' }} href="/nhan-dien"><Icon n="camera" s={22} />{t('Nhận diện bằng ảnh', 'Identify by photo')}</Link></section>
  </main>;
}
