import type { Metadata } from 'next';
import Link from 'next/link';
import { and, count, eq } from 'drizzle-orm';
import { claim } from '@/actions/buyer';
import { Back, Field, Form, ScanPing, Share, Submit } from '@/components/client';
import { GiftSheet } from '@/components/gift';
import { Icon, Seal, Stamp, Weave } from '@/components/icon';
import { Kv, Photo } from '@/components/ui';
import { db, members } from '@/db';
import { getUser } from '@/lib/auth';
import { craftName, day, when } from '@/lib/format';
import { CRAFT_EN, T, VERDICT } from '@/lib/i18n';
import { cleanCode, intact, riskOf, showCode } from '@/lib/passport';
import { findPassport } from '@/lib/passport-view';
import { one, type SP } from '@/lib/query';
import { readProof } from '@/lib/tap';

type Props = { params: Promise<{ code: string }>; searchParams: SP };
export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const p = await findPassport((await params).code);
  if (!p) return { title: 'Không tìm thấy hộ chiếu', robots: { index: false } };
  const s = p.snapshot;
  return { title: s.product.name, description: `Hộ chiếu số của ${s.product.name}, ${s.workshop.name}.`, robots: { index: false }, openGraph: { title: `Hộ chiếu số: ${s.product.name}`, description: s.product.summary, images: s.product.images.slice(0, 1).map((i) => `/anh/${i}`) } };
}
const ascii = (s: string) => s.normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/[đĐ]/g, 'D').toUpperCase().replace(/[^A-Z0-9]+/g, '<');
export default async function Page({ params, searchParams }: Props) {
  const [{ code: raw }, q] = await Promise.all([params, searchParams]);
  const p = await findPassport(raw), code = cleanCode(raw).slice(0, 20);
  if (!p) return (
    <main className="page"><header className="bar"><Back href="/quet" /><h1>Không tìm thấy</h1></header><div className="stack">
      <div className="verdict bad"><span className="mk"><Icon n="cross" /></span><div><b>Mã {code} không có trong hệ thống</b>Có thể bạn gõ nhầm, hoặc tem không do CHẠM cấp.</div></div>
      <Link className="btn" href="/quet">Quét hoặc gõ lại</Link><Link className="btn alt" href={`/bao-cao?ma=${code}`}>Báo tem đáng ngờ</Link></div></main>);
  const en = one(q.lang) === 'en', L = T[en ? 'en' : 'vi'], s = p.snapshot, sp = s.product;
  const [u, proof, risk] = await Promise.all([getUser(), readProof(p.code, one(q.k)), riskOf(p.id)]);
  const mine = !!u && p.ownerId === u.id;
  const [{ n: staff }] = u ? await db.select({ n: count() }).from(members).where(and(eq(members.workshopId, p.workshopId), eq(members.userId, u.id))) : [{ n: 0 }];
  const v = VERDICT[p.status === 'recalled' ? 'recalled' : !intact(p, p.events) ? 'broken' : proof?.fresh ? (proof.virtual ? 'test' : 'nfc') : proof ? 'stale' : risk.watch ? 'watch' : p.tag && !p.tag.disabled ? 'hasNfc' : 'qr'];
  const name = en && sp.nameEn ? sp.nameEn : sp.name, sum = en && sp.summaryEn ? sp.summaryEn : sp.summary;
  const self = (o: Record<string, string>) => `/p/${p.code}?${new URLSearchParams({ ...(one(q.k) ? { k: one(q.k) } : {}), ...o })}`;
  return (
    <main className="page" lang={en ? 'en' : 'vi'}><ScanPing code={p.code} k={one(q.k)} />
      <header className="pp-cover"><Weave /><div className="row" style={{ marginBottom: 18 }}><Back href="/kham-pha" /><span className="grow" /><Link className="btn sm" style={{ background: 'rgba(255,255,255,.14)' }} href={self(en ? {} : { lang: 'en' })} replace>{L.other}</Link><Share title={name} path={`/p/${p.code}`} /></div>
        <div className="row"><Seal s={46} /><div><p style={{ font: '700 21px/1.2 var(--disp)' }}>{L.doc}</p><p className="en">{L.sub}</p></div></div></header>
      <div className="pp-page"><div className="pp-top"><div className="ph"><Photo id={sp.images[0]} craft={sp.craft} alt={name} eager /></div>
        <dl className="pp-f"><div><dt>{en ? 'Name' : 'Tên'}</dt><dd style={{ fontSize: 18 }}>{name}</dd></div><div><dt>{L.by}</dt><dd>{s.artisan?.name ?? s.workshop.name}</dd></div><div><dt>{L.made}</dt><dd className="num">{day(s.madeOn)}</dd></div><div><dt>{L.serial}</dt><dd className="num">{p.serial}</dd></div></dl></div>
        <div className="stampbox"><Stamp top={`${(s.workshop.village ?? s.workshop.province).toUpperCase()} ĐÃ ĐÓNG DẤU`} bottom={day(p.createdAt).slice(0, 5)} /></div>
        <div className="mrz" aria-hidden="true">{`P<VNM${ascii(sp.name)}`.padEnd(44, '<')}{'\n'}{`${p.code}<${String(p.serial).padStart(5, '0')}<${s.madeOn.replace(/-/g, '')}`.padEnd(44, '<')}</div></div>
      <div className="stack l" style={{ marginTop: 14 }}>
        <div className="stack">
          {one(q.nhan) && mine && <p className="msg ok" role="status">Món đồ đã vào tủ đồ của bạn.</p>}
          <div className={`verdict ${v.k}`} role="status"><span className="mk"><Icon n={v.icon} /></span><div><b>{v[en ? 'en' : 'vi'][0]}</b>{p.status === 'recalled' && p.recallNote ? p.recallNote : v[en ? 'en' : 'vi'][1]}</div></div>
          {p.workshop.demo && <p className="msg info">{en ? 'Sample data for demonstration. Not a real product.' : 'Dữ liệu mẫu để dùng thử, không phải sản phẩm thật.'}</p>}
          {staff > 0 && <Link className="btn alt" href={`/xuong/${p.workshop.slug}/ho-chieu/${p.code}`}>Mở trong khu vực cơ sở</Link>}
          {p.ownerId ? mine ? <GiftSheet id={p.id} name={sp.name} /> : <p className="card">{en ? 'This piece is registered to an owner.' : 'Món đồ này đã có chủ. Nếu bạn đang mua lại, hãy nhờ người bán chuyển sang tên bạn.'}</p>
            : p.status === 'active' && <details className="fold"><summary>{en ? 'I own this piece' : 'Đây là đồ của tôi'}</summary><div>{u ? <Form action={claim} hidden={{ code: p.code }}><Field label="Mã sở hữu" name="claim" hint="6 ký tự in trên phần giấy kèm theo tem." autoCapitalize="characters" autoComplete="off" maxLength={8} /><Submit busy="Đang kiểm tra…">Đưa vào tủ đồ</Submit></Form> : <div className="stack"><p>Đăng nhập rồi nhập mã sở hữu để đứng tên món đồ này.</p><Link className="btn" href={`/dang-nhap?tiep=/p/${p.code}`}>Đăng nhập</Link></div>}</div></details>}
        </div>
        {sum && <p style={{ fontSize: 18 }}>{sum}</p>}
        {sp.images.length > 1 && <div className="gal many">{sp.images.map((i, k) => <img key={i} src={`/anh/${i}`} alt={`${name}, ${en ? 'photo' : 'ảnh'} ${k + 1}`} loading="lazy" />)}</div>}
        <div className="card"><Kv rows={[[L.no, <span key="n" className="num">{showCode(p.code)}</span>], [L.craft, en ? CRAFT_EN[sp.craft] : craftName(sp.craft)], [L.material, sp.materials], [L.tech, sp.technique], [L.size, sp.dimensions], [L.weight, sp.weight], [L.days, sp.makingDays ? `${sp.makingDays} ${L.dayU}` : null], [L.shop, p.workshop.status === 'approved' ? <Link key="w" className="link" href={`/co-so/${p.workshop.slug}`}>{s.workshop.name}</Link> : s.workshop.name], [L.village, s.workshop.village], [L.addr, `${s.workshop.address}, ${s.workshop.province}`]]} /></div>
        {sp.story && <section className="stack" lang="vi"><h2>{L.story}</h2><p className="pre">{sp.story}</p></section>}
        {sp.steps.length > 0 && <section className="stack" lang="vi"><h2>{L.steps}</h2><ol className="steps">{sp.steps.map((x, i) => <li key={i}><div><h3>{x.title}</h3>{x.detail && <p className="muted">{x.detail}</p>}</div></li>)}</ol></section>}
        {sp.care && <section className="stack" lang="vi"><h2>{L.care}</h2><p className="pre">{sp.care}</p></section>}
        <section className="stack"><h2>{L.trail}</h2><div className="card"><ol className="trail">{p.events.map((e) => <li key={e.id}><div><b className="b">{L[e.type]}</b><p className="small muted">{when(e.at)}{e.detail && !(p.status === 'recalled' && e.type === 'recalled') ? `. ${e.detail}` : ''}</p></div></li>)}</ol></div>
          <details className="fold"><summary>{en ? 'Record fingerprint' : 'Dấu vân tay hồ sơ'}</summary><div className="stack s"><p className="small muted">{en ? 'Any change to the record after issue gives a different code.' : 'Sửa bất kỳ chữ nào sau khi cấp thì dãy này sẽ khác. Trang tự kiểm tra mỗi lần mở.'}</p><p className="hash">{p.snapshotHash}</p></div></details></section>
        <div className="stack">{p.product.status === 'active' && p.workshop.status === 'approved' && <Link className="btn alt" href={`/san-pham/${p.product.id}`}>{en ? 'See this product' : p.product.forSale && p.product.stock > 0 ? 'Mua thêm món này' : 'Xem trang sản phẩm'}</Link>}<Link className="link" style={{ textAlign: 'center', padding: 12 }} href={`/bao-cao?ma=${p.code}`}>{en ? 'Report a problem' : 'Báo món đồ đáng ngờ'}</Link></div>
      </div>
    </main>
  );
}
