import Link from 'next/link';
import { and, desc, eq, inArray } from 'drizzle-orm';
import { Icon, Seal, Weave } from '@/components/icon';
import { ProductCard } from '@/components/ui';
import { db, products, villages, workshops } from '@/db';
import { getUser } from '@/lib/auth';
import { craftName, CRAFTS } from '@/lib/format';
import { live } from '@/lib/query';

export const metadata = { title: 'Khám phá' };
export default async function Page() {
  const [u, items, vs] = await Promise.all([
    getUser(),
    db.query.products.findMany({ where: and(eq(products.status, 'active'), inArray(products.workshopId, live())), orderBy: [desc(products.createdAt)], limit: 8, with: { images: { orderBy: (i, { asc }) => asc(i.position), limit: 1 }, workshop: true } }),
    db.query.villages.findMany({ orderBy: villages.name, limit: 8, with: { workshops: { where: eq(workshops.status, 'approved'), columns: { id: true } } } }),
  ]);
  return (
    <main className="page wide stack l">
      <div className="between" style={{ paddingTop: 'calc(var(--sat) + 12px)' }}><Link href="/" className="logo"><Seal />CHẠM</Link>{u ? <Link className="ic" href="/thong-bao" aria-label="Thông báo"><Icon n="bell" /></Link> : <Link className="btn alt sm" href="/dang-nhap">Đăng nhập</Link>}</div>
      <section className="hero"><Weave />
        <h1>Món đồ này do ai làm ra?</h1>
        <p>Quét tem QR hoặc chạm tem NFC trên sản phẩm để xem nghệ nhân, chất liệu và làng nghề.</p>
        <div className="btns"><Link className="btn" href="/quet"><Icon n="scan" s={22} />Quét tem</Link></div>
      </section>
      <nav aria-label="Theo nghề"><div className="chips">{Object.entries(CRAFTS).filter(([k]) => k !== 'khac').map(([k, v]) => <Link key={k} className="chip" href={`/tim?nghe=${k}`}>{v}</Link>)}</div></nav>
      <section className="stack"><div className="between"><h2>Mới có trên CHẠM</h2>{items.length > 0 && <Link className="link small" href="/tim">Xem tất cả</Link>}</div>
        {items.length ? <div className="grid">{items.map((p) => <ProductCard key={p.id} p={p} />)}</div> : <div className="card stack"><p>Chưa có sản phẩm nào được đăng. Nếu bạn làm nghề, hãy là cơ sở đầu tiên.</p><Link className="btn" href="/xuong/mo">Mở cơ sở trên CHẠM</Link></div>}
      </section>
      {vs.length > 0 && <section className="stack"><div className="between"><h2>Làng nghề</h2><Link className="link small" href="/lang-nghe">Xem tất cả</Link></div>
        <div className="list">{vs.slice(0, 5).map((v) => <Link key={v.id} href={`/lang-nghe/${v.slug}`}><span className="grow"><b className="b">{v.name}</b><span className="small muted" style={{ display: 'block' }}>{craftName(v.craft)}, {v.province}</span></span><Icon n="next" s={20} /></Link>)}</div></section>}
      <section className="card stack"><h2>Không có tem?</h2><p className="muted">Chụp món đồ, AI gợi ý đó là gì và nên hỏi người bán điều gì.</p><Link className="btn alt" href="/nhan-dien"><Icon n="camera" s={22} />Nhận diện bằng ảnh</Link></section>
    </main>
  );
}
