import Link from 'next/link';
import { cookies } from 'next/headers';
import { redirect } from 'next/navigation';
import { and, desc, eq, inArray } from 'drizzle-orm';
import { LangSwitch } from '@/components/lang';
import { Icon, Seal, Weave } from '@/components/icon';
import { ProductCard } from '@/components/ui';
import { db, products, villages, workshops } from '@/db';
import { getUser } from '@/lib/auth';

import { live } from '@/lib/query';
import { getF, meta } from '@/lib/lang';

export const generateMetadata = meta('Khám phá', 'Explore');
export default async function Page() {
  const { t, lang, craftName, crafts } = await getF();
  // Lần đầu mở ứng dụng thì qua màn chào. Người quét tem vào thẳng hộ chiếu, không bị chặn.
  if (!(await cookies()).has('cham_ob') && !(await getUser())) redirect('/bat-dau');
  const [u, items, vs] = await Promise.all([
    getUser(),
    db.query.products.findMany({ where: and(eq(products.status, 'active'), inArray(products.workshopId, live())), orderBy: [desc(products.createdAt)], limit: 8, with: { images: { orderBy: (i, { asc }) => asc(i.position), limit: 1 }, workshop: true } }),
    db.query.villages.findMany({ orderBy: villages.name, limit: 8, with: { workshops: { where: eq(workshops.status, 'approved'), columns: { id: true } } } }),
  ]);
  return (
    <main className="page wide stack l">
      <div className="row" style={{ paddingTop: 'calc(var(--sat) + 12px)' }}><Link href="/" className="logo"><Seal />CHẠM</Link><span className="grow" /><LangSwitch />{u ? <Link className="ic" href="/thong-bao" aria-label={t('Thông báo', 'Notifications')}><Icon n="bell" /></Link> : <Link className="btn sm" href="/dang-nhap">{t('Đăng nhập', 'Sign in')}</Link>}</div>
      <section className="hero"><Weave />
        <h1>{t('Món đồ này do ai làm ra?', 'Who made this piece?')}</h1>
        <p>{t('Quét tem QR hoặc chạm tem NFC trên sản phẩm để xem nghệ nhân, chất liệu và làng nghề.', 'Scan the QR code or tap the NFC tag to meet the maker, the materials and the village behind it.')}</p>
        <div className="btns"><Link className="btn" href="/quet"><Icon n="scan" s={22} />{t('Quét tem', 'Scan')}</Link></div>
      </section>
      <nav aria-label={t('Theo nghề', 'By craft')}><div className="chips">{Object.entries(crafts).filter(([k]) => k !== 'khac').map(([k, v]) => <Link key={k} className="chip" href={`/tim?nghe=${k}`}>{v}</Link>)}</div></nav>
      <section className="stack"><div className="between"><h2>{t('Mới có trên CHẠM', 'New on CHẠM')}</h2>{items.length > 0 && <Link className="link small" href="/tim">{t('Xem tất cả', 'See all')}</Link>}</div>
        {items.length ? <div className="grid">{items.map((p) => <ProductCard key={p.id} p={p} />)}</div> : <div className="card stack"><p>{t('Chưa có sản phẩm nào được đăng. Nếu bạn làm nghề, hãy là cơ sở đầu tiên.', 'Nothing here yet. If you make crafts, be the first workshop.')}</p><Link className="btn" href="/xuong">{t('Mở cơ sở trên CHẠM', 'Open a workshop on CHẠM')}</Link></div>}
      </section>
      {vs.length > 0 && <section className="stack"><div className="between"><h2>{t('Làng nghề', 'Craft villages')}</h2><Link className="link small" href="/lang-nghe">{t('Xem tất cả', 'See all')}</Link></div>
        <div className="list">{vs.slice(0, 5).map((v) => <Link key={v.id} href={`/lang-nghe/${v.slug}`}><span className="grow"><b className="b">{v.name}</b><span className="small muted" style={{ display: 'block' }}>{craftName(v.craft)}, {v.province}</span></span><Icon n="next" s={20} /></Link>)}</div></section>}
      <section className="card stack"><h2>{t('Không có tem?', 'No tag?')}</h2><p className="muted">{t('Chụp món đồ, AI gợi ý đó là gì và nên hỏi người bán điều gì.', 'Take a photo. The AI suggests what it is and what to ask the seller.')}</p><Link className="btn alt" href="/nhan-dien"><Icon n="camera" s={22} />{t('Nhận diện bằng ảnh', 'Identify by photo')}</Link></section>
    </main>
  );
}
