import type { Metadata } from 'next';
import Link from 'next/link';
import { and, count, desc, eq } from 'drizzle-orm';
import { Gallery } from '@/components/gallery';
import { OfflineCopy } from '@/components/offline-copy';
import { offlinePublicItem } from '@/lib/offline-copy';
import { askTransfer, claim } from '@/actions/buyer';
import { askClaim } from '@/actions/community';
import { ActButton, Field, Form, Images, ScanPing, Share, Sheet, Submit } from '@/components/client';
import { Kin } from '@/components/kin';
import { GiftSheet, ProofSheet } from '@/components/gift';
import { ProductBody, ShopStrip, specRows } from '@/components/product-body';
import { LangProvider } from '@/components/lang';
import { LangMenu } from '@/components/site-nav';
import { Icon, Seal, Stamp } from '@/components/icon';
import { Crumbs, Photo } from '@/components/ui';
import { artisans, claimRequests, db, members, products, users } from '@/db';
import { getUser } from '@/lib/auth';
import { makeF } from '@/lib/fmt';
import { T, VERDICT } from '@/lib/i18n';
import { getLang } from '@/lib/lang';
import { cleanCode, intact, planOf, riskOf, showCode } from '@/lib/passport';
import { findPassport } from '@/lib/passport-view';
import { one, type SP } from '@/lib/query';
import { readOwner, readProof } from '@/lib/tap';

type Props = { params: Promise<{ code: string }>; searchParams: SP };
export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const p = await findPassport((await params).code);
  const { t, c } = makeF(await getLang());
  if (!p) return { title: t('Không tìm thấy hộ chiếu', 'Passport not found'), robots: { index: false } };
  const s = p.snapshot, name = c(s.product.name, s.product.nameEn);
  return { title: name, description: t(`Hộ chiếu số của ${name}, ${s.workshop.name}.`, `The digital passport of ${name}, by ${s.workshop.name}.`), robots: { index: false }, openGraph: { title: t(`Hộ chiếu số: ${name}`, `Digital passport: ${name}`), description: c(s.product.summary, s.product.summaryEn), images: s.product.images.slice(0, 1).map((i) => `/anh/${i}`) } };
}
const ascii = (s: string) => s.normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/[đĐ]/g, 'D').toUpperCase().replace(/[^A-Z0-9]+/g, '<');
export default async function Page({ params, searchParams }: Props) {
  const [{ code: raw }, q] = await Promise.all([params, searchParams]);
  const p = await findPassport(raw), code = cleanCode(raw).slice(0, 20);
  const want = one(q.lang), F = makeF(want === 'en' || want === 'vi' ? want : await getLang()), { t, c, en, day, when } = F;
  if (!p) return (
    <main className="wrap" style={{ maxWidth: 640, paddingTop: 28, paddingBottom: 48 }}><div className="stack"><h1>{t('Không tìm thấy hộ chiếu', 'Passport not found')}</h1>
      <div className="verdict bad"><span className="mk"><Icon n="cross" /></span><div><b>{t(`Mã ${code} không có trong hệ thống`, `${code} is not in our register`)}</b>{t('Có thể bạn gõ nhầm, hoặc tem không do CHẠM cấp.', 'You may have mistyped it, or CHẠM did not issue this tag.')}</div></div>
      <div className="acts"><Link className="btn" href="/quet">{t('Quét hoặc gõ lại', 'Scan or type again')}</Link><Link className="btn alt" href={`/bao-cao?ma=${code}`}>{t('Báo tem đáng ngờ', 'Report this tag')}</Link></div></div></main>);
  const L = T[en ? 'en' : 'vi'], s = p.snapshot, sp = s.product, u = await getUser(), mine = !!u && p.ownerId === u.id;
  const [proof, risk, chu, [{ n: staff }], [live], asked] = await Promise.all([readProof(p.code, one(q.k)), riskOf(p.id), readOwner(p.code, p.ownerId, one(q.chu)),
    u ? db.select({ n: count() }).from(members).where(and(eq(members.workshopId, p.workshopId), eq(members.userId, u.id))) : [{ n: 0 }],
    db.select({ slug: products.slug, birth: artisans.birthYear, bio: artisans.bio, bioEn: artisans.bioEn, img: artisans.imageId, aid: artisans.id, name: artisans.name }).from(products).leftJoin(artisans, eq(artisans.id, products.artisanId)).where(eq(products.id, p.productId)),
    u && !p.ownerId ? db.select({ status: claimRequests.status, answer: claimRequests.answer }).from(claimRequests).where(and(eq(claimRequests.passportId, p.id), eq(claimRequests.userId, u.id))).orderBy(desc(claimRequests.createdAt)).limit(1) : []]);
  const validRecord = intact(p, p.events);
  const v = VERDICT[p.status === 'recalled' ? 'recalled' : !validRecord ? 'broken' : proof?.fresh ? (proof.virtual ? 'test' : 'nfc') : proof ? 'stale' : risk.watch ? 'watch' : p.tag && !p.tag.disabled ? 'hasNfc' : 'qr'];
  const offline = validRecord && p.status === 'active' && !one(q.k) && !one(q.chu) && !one(q.nhan) && p.product.status === 'active' && p.workshop.status === 'approved' ? offlinePublicItem(sp, p.workshop.demo) : null;
  const name = c(sp.name, sp.nameEn), same = live?.name === s.artisan?.name;
  const [boss] = chu === 'ok' ? await db.select({ name: users.name }).from(users).where(eq(users.id, p.ownerId!)) : [];
  const short = (n: string) => { const a = n.trim().split(/\s+/); return a.length > 1 ? `${a.at(-1)} ${a[0][0]}.` : a[0]; };
  const data = (await planOf(p.workshopId)).sub?.plan === 'export';
  const hands = p.events.filter((e) => e.type === 'claimed' || e.type === 'transferred').length;
  return (
    <LangProvider lang={F.lang}><main lang={F.lang}><ScanPing code={p.code} k={one(q.k)} />
      <div className="pv0"><div className="wrap stack" style={{ gap: 14 }}>
        {want && <div className="row"><span className="grow" /><LangMenu now={F.lang} /></div>}
        {p.workshop.demo && <div className="verdict warn" role="note"><span className="mk"><Icon n="warn" /></span><div><b>{t('Hộ chiếu minh họa', 'Demonstration passport')}</b>{t('Xưởng, nghệ nhân và thông tin món đồ này là dữ liệu minh họa. Không dùng hồ sơ này để xác nhận nguồn gốc, chứng nhận hoặc quyền sở hữu món đồ thật.', 'The workshop, artisan and product details are illustrative. Do not use this record to verify the origin, certification or ownership of a real piece.')}</div></div>}
        {one(q.nhan) && mine && <p className="msg ok" role="status">{t('Món đồ đã vào tủ đồ của bạn.', 'This piece is now in your collection.')}</p>}
        {chu === 'ok' && <div className="verdict ok" role="status"><span className="mk"><Icon n="user" /></span><div><b>{t(`${short(boss.name)} đang đứng tên ${name}, số ${p.serial}`, `${short(boss.name)} is the registered owner of ${name}, no. ${p.serial}`)}</b>{t('Mã mở từ tài khoản đang đứng tên, kiểm tra lúc ', 'Code from the registered account. Checked at ')}{when(new Date())}. {t('Đây là xác nhận bản ghi CHẠM, không chứng minh vật thật hay quyền sở hữu pháp lý.', 'This confirms the CHẠM registration, not the physical object or legal title.')}</div></div>}
        {chu === 'old' && <div className="verdict warn" role="status"><span className="mk"><Icon n="warn" /></span><div><b>{t('Mã xác nhận chủ đã hết hiệu lực', 'This proof of ownership has expired')}</b>{t('Mã có hiệu lực 10 phút. Nhờ người bán mở mã mới ngay trước mặt bạn.', 'It is valid for 10 minutes. Ask the seller to open a new one in front of you.')}</div></div>}
        {chu === 'bad' && <div className="verdict bad" role="alert"><span className="mk"><Icon n="cross" /></span><div><b>{t('Mã không khớp tài khoản đang đứng tên', 'This code does not match the registered account')}</b>{t('Người đưa mã không đứng tên món này, hoặc mã đã bị sửa. Đừng trả tiền.', 'The person showing it is not the registered owner, or the code was altered. Do not pay.')}</div></div>}
        {p.workshop.status === 'suspended' && <div className="verdict warn" role="status"><span className="mk"><Icon n="warn" /></span><div><b>{t(`CHẠM đang tạm khóa ${s.workshop.name}`, `CHẠM has suspended ${s.workshop.name}`)}</b>{t('Hồ sơ của món này vẫn giữ nguyên. Cần hỏi thêm thì nhắn CHẠM.', 'The record of this piece is unchanged. Contact CHẠM if you have questions.')}</div></div>}
        <div className={`verdict ${v.k}`} role="status"><span className="mk"><Icon n={v.icon} /></span><div><b>{v[en ? 'en' : 'vi'][0]}</b>{p.status === 'recalled' && p.recallNote ? p.recallNote : v[en ? 'en' : 'vi'][1]}</div></div>
        <div className="pvg stack">
          <div className="idc"><div className="hd"><Seal s={34} /><div><b>{L.doc}</b>{t('Riêng cho chiếc này', 'For this piece only')}</div></div><div className="idn"><span className="im"><Photo id={sp.images[0]} craft={sp.craft} alt="" eager /></span><div><b>{name}</b><span>{s.artisan?.name ?? s.workshop.name}, {s.workshop.name}</span></div></div><div className="bd"><dl>{([[L.no, showCode(p.code)], [L.serial, p.serial], [L.by, s.artisan?.name ?? s.workshop.name], [L.made, day(s.madeOn)], [L.shop, s.workshop.name], [L.village, s.workshop.village], [t('Số đời chủ', 'Owners so far'), hands || t('Chưa có chủ', 'None yet')]] as [string, string | number | null][]).filter(([, x]) => x !== null && x !== '').map(([a, b]) => <div key={a} style={{ display: 'contents' }}><dt>{a}</dt><dd className="num">{b}</dd></div>)}</dl></div>
            <div className="stampbox"><Stamp top={`${s.workshop.name.toUpperCase()} ${t('ĐÃ CẤP', 'ISSUED')}`} bottom={new Date(p.createdAt).toLocaleDateString('vi-VN', { timeZone: 'Asia/Ho_Chi_Minh', day: '2-digit', month: '2-digit' }).replace('-', '/')} /></div>
            <div className="mrz" aria-hidden="true">{`P<VNM${ascii(sp.name)}`.padEnd(44, '<')}{'\n'}{`${p.code}<${String(p.serial).padStart(5, '0')}<${s.madeOn.replace(/-/g, '')}`.padEnd(44, '<')}</div></div>
          <div className="ownp" id="chu">{mine ? <><h2>{t('Món này đứng tên bạn', 'This piece is in your name')}</h2><p className="muted">{t(`Từ ${day(p.claimedAt!)}. Hộp và mã trong hộp không còn cần nữa.`, `Since ${day(p.claimedAt!)}. You no longer need the box or its code.`)}</p><div className="stack"><ProofSheet id={p.id} /><GiftSheet id={p.id} name={name} /></div></>
            : p.ownerId ? <><h2>{t('Món này đã có chủ', 'This piece has an owner')}</h2><p>{t('Đang mua lại? Nhờ người bán mở Mã xác nhận chủ cho bạn quét. Chỉ tài khoản đang đứng tên trên CHẠM mới có thể tạo đường dẫn sang tên.', 'Buying it second-hand? Ask the seller to show the proof of ownership. Only the currently registered CHẠM account can create a transfer link.')} <Link className="link" href="/huong-dan#mua-lai">{t('Mua lại an toàn', 'Buying safely')}</Link></p>{u ? <ActButton action={askTransfer} hidden={{ code: p.code }} className="btn alt">{t('Nhờ chủ hiện tại sang tên', 'Ask the owner to transfer it')}</ActButton> : null}<p className="muted small">{t('Vừa mua mới mà thấy dòng này thì tem có thể đã bị chép. ', 'Just bought it new? The tag may have been copied. ')}<Link className="link" href={`/bao-cao?ma=${p.code}`}>{t('Báo cho CHẠM', 'Tell us')}</Link></p></>
            : p.status !== 'active' ? <><h2>{t('Không nhận sở hữu được', 'Cannot be claimed')}</h2><p>{t('Hộ chiếu đã bị thu hồi.', 'This passport was recalled.')}</p></>
            : <><h2>{t('Món này là của bạn?', 'Is this yours?')}</h2>{u ? <Form action={claim} hidden={{ code: p.code }}><Field label={t('Mã sở hữu, 6 ký tự', 'Claim code, 6 characters')} name="claim" hint={t('In trên mảnh giấy trong hộp, khác với số hộ chiếu dưới mã QR. Chỉ cần nhập một lần.', 'Printed on the slip inside the box. It is not the passport number under the QR code. You only enter it once.')} autoCapitalize="characters" autoComplete="off" maxLength={8} /><Submit busy={t('Đang kiểm tra…', 'Checking…')}>{t('Đưa vào tủ đồ của tôi', 'Add to my collection')}</Submit></Form> : <><p>{t('Nhập mã sở hữu trong hộp để đứng tên món đồ. Sau này bạn tặng, bán lại hay để lại cho con đều sang tên được.', 'Enter the code from the box to put this piece in your name. Later you can give it, sell it or pass it on, and the name moves with it.')}</p><Link className="btn" href={`/dang-nhap?tiep=/p/${p.code}`}>{t('Đăng nhập để nhận', 'Sign in to claim')}</Link></>}
              {asked[0]?.status === 'open' ? <p className="msg info">{t('Yêu cầu cấp lại của bạn đã tới xưởng, đang chờ xem.', 'Your request has reached the workshop and is waiting.')}</p> : <>{asked[0]?.status === 'rejected' && <p className="msg warn"><b>{t('Xưởng chưa xác nhận', 'Not confirmed')}</b>{asked[0].answer}</p>}{u ? <Sheet title={t('Mất mã sở hữu', 'Lost the claim code')} trigger={t('Mất hộp, mất mã?', 'Lost the box or the code?')} className="link small ghostb"><p>{t('Gửi ảnh món đồ cùng hóa đơn hoặc tin nhắn lúc mua. Xưởng đối chiếu với sổ bán hàng rồi xác nhận, món đồ tự vào tủ của bạn.', 'Send a photo of the piece with the receipt or your chat from when you bought it. The workshop checks its records and confirms, and the piece joins your collection.')}</p><Form action={askClaim} hidden={{ code: p.code }}><Images name="image" max={1} purpose="claim-evidence" label={t('Ảnh món đồ hoặc hóa đơn', 'Photo of the piece or receipt')} hint={t('Ảnh riêng tư, chỉ bạn, CHẠM và xưởng xử lý yêu cầu xem được. Che thông tin không liên quan trên hóa đơn hoặc tin nhắn trước khi tải.', 'This photo is private to you, CHẠM and the workshop handling your request. Redact unrelated personal information from receipts or messages before uploading.')} /><Field label={t('Bạn mua ở đâu, khi nào?', 'Where and when did you buy it?')} name="note" area rows={3} maxLength={600} /><Submit>{t('Gửi cho xưởng', 'Send to the workshop')}</Submit></Form></Sheet> : <p className="small muted">{t('Mất mã? Đăng nhập rồi xin xưởng xác nhận lại.', 'Lost the code? Sign in and ask the workshop to confirm you.')}</p>}</>}</>}
            {data && <a className="link small" href={`/p/${p.code}/du-lieu`}>{t('Dữ liệu cho nhà nhập khẩu', 'Data for importers')}</a>}{staff > 0 && <Link className="link small" href={`/xuong/${p.workshop.slug}/ho-chieu/${p.code}`}>{t('Mở trong khu quản lý xưởng', 'Open in the workshop portal')}</Link>}</div></div></div></div>
      <div className="wrap">{p.product.status === 'active' && live?.slug && <Crumbs items={[[t('Sản phẩm', 'Products'), '/san-pham'], [name, `/san-pham/${live.slug}`], [t(`Chiếc số ${p.serial}`, `Piece no. ${p.serial}`)]]} />}
        <div className="pd" style={{ paddingTop: 14 }}><Gallery ids={sp.images} alt={name} /><div className="pi"><h1>{name}</h1><p className="by">{p.workshop.status === 'approved' ? <Link href={`/nha-ban/${p.workshop.slug}`}>{s.workshop.name}</Link> : s.workshop.name}, {s.workshop.address}, {s.workshop.province}</p>{sp.summary && <p className="ld">{c(sp.summary, sp.summaryEn)}</p>}<dl className="sp">{(await specRows(sp)).map(([a, b]) => <div key={a} style={{ display: 'contents' }}><dt>{a}</dt><dd>{b}</dd></div>)}</dl><div className="acts"><Share title={name} path={`/p/${p.code}`} className="btn alt"><Icon n="share" s={18} />{t('Chia sẻ', 'Share')}</Share>{p.product.status === 'active' && p.workshop.status === 'approved' && <Link className="btn alt" href={`/san-pham/${live?.slug ?? p.product.id}`}>{t('Xem trang sản phẩm', 'See the product page')}</Link>}</div>{offline && <OfflineCopy item={offline}/>}</div></div>
        <ProductBody p={sp} maker={s.artisan ? { ...s.artisan, ...(same ? { birthYear: live?.birth, bio: live?.bio ?? '', bioEn: live?.bioEn ?? '', imageId: live?.img, id: live?.aid ?? undefined } : {}) } : null} extra={[['hanh-trinh', t('Hành trình', 'Journey'), <><h2>{t('Hành trình của chiếc này', 'The journey of this piece')}</h2><ol className="trail">{p.events.map((e) => <li key={e.id}><div><b className="b">{L[e.type]}</b><p className="small muted">{when(e.at)}{e.detail && !(en && e.type !== 'recalled') && !(p.status === 'recalled' && e.type === 'recalled') ? `. ${e.detail}` : ''}</p></div></li>)}</ol><details className="fold" style={{ maxWidth: '46em', background: 'var(--bg)' }}><summary>{t('Dấu vân tay hồ sơ', 'Record fingerprint')}</summary><div className="stack s"><p className="small muted">{t('Sửa bất kỳ chữ nào sau khi cấp thì dãy này sẽ khác. Trang tự kiểm tra mỗi lần mở.', 'Any change to the record after issue gives a different code. This page checks it every time.')}</p><p className="hash">{p.snapshotHash}</p></div></details><p><Link className="link small" href={`/bao-cao?ma=${p.code}`}>{t('Báo món đồ đáng ngờ', 'Report a problem')}</Link></p></>]]} shop={p.workshop.status === 'approved' ? <ShopStrip w={p.workshop} /> : undefined} more={<Kin id={p.product.id} shop={p.workshop} />} /></div>
    </main></LangProvider>
  );
}
