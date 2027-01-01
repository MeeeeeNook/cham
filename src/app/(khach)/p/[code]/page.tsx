import type { Metadata } from 'next';
import Link from 'next/link';
import { and, count, desc, eq } from 'drizzle-orm';
import { askTransfer, claim } from '@/actions/buyer';
import { askClaim } from '@/actions/community';
import { ActButton, Field, Form, Images, ScanCount, Sheet, Submit } from '@/components/client';
import { GiftSheet, ProofSheet } from '@/components/gift';
import { LangProvider } from '@/components/lang';
import { Icon } from '@/components/icon';
import { Photo } from '@/components/ui';
import { claimRequests, db, members, users } from '@/db';
import { getUser } from '@/lib/auth';
import { makeF } from '@/lib/fmt';
import { T, VERDICT } from '@/lib/i18n';
import { getLang } from '@/lib/lang';
import { cleanCode, intact, riskOf, scansOf, showCode } from '@/lib/passport';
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
export default async function Page({ params, searchParams }: Props) {
  const [{ code: raw }, q] = await Promise.all([params, searchParams]);
  const p = await findPassport(raw), code = cleanCode(raw).slice(0, 20);
  const want = one(q.lang), F = makeF(want === 'en' || want === 'vi' ? want : await getLang()), { t, c, en, day, when } = F;
  if (!p) return (
    <main className="wrap" style={{ maxWidth: 640, paddingTop: 28, paddingBottom: 48 }}><div className="stack"><h1>{t('Không tìm thấy hộ chiếu', 'Passport not found')}</h1>
      <div className="verdict bad"><span className="mk"><Icon n="cross" /></span><div><b>{t(`Mã ${code} không có trong hệ thống`, `${code} is not in our register`)}</b>{t('Có thể bạn gõ nhầm, hoặc tem không do CHẠM cấp.', 'You may have mistyped it, or CHẠM did not issue this tag.')}</div></div>
      <div className="acts"><Link className="btn" href="/quet">{t('Quét hoặc gõ lại', 'Scan or type again')}</Link><Link className="btn alt" href={`/bao-cao?ma=${code}`}>{t('Báo tem đáng ngờ', 'Report this tag')}</Link></div></div></main>);
  const L = T[en ? 'en' : 'vi'], s = p.snapshot, sp = s.product, u = await getUser(), mine = !!u && p.ownerId === u.id;
  const [proof, risk, chu, [{ n: staff }], seen, asked] = await Promise.all([readProof(p.code, one(q.k)), riskOf(p.id), readOwner(p.code, p.ownerId, one(q.chu)),
    u ? db.select({ n: count() }).from(members).where(and(eq(members.workshopId, p.workshopId), eq(members.userId, u.id))) : [{ n: 0 }], scansOf(p.id),
    u && !p.ownerId ? db.select({ status: claimRequests.status, answer: claimRequests.answer }).from(claimRequests).where(and(eq(claimRequests.passportId, p.id), eq(claimRequests.userId, u.id))).orderBy(desc(claimRequests.createdAt)).limit(1) : []]);
  const v = VERDICT[p.status === 'recalled' ? 'recalled' : !intact(p, p.events) ? 'broken' : proof?.fresh ? (proof.virtual ? 'test' : 'nfc') : proof ? 'stale' : risk.watch ? 'watch' : p.tag && !p.tag.disabled ? 'hasNfc' : one(q.c) === '1' ? 'plain' : 'qr'];
  const name = c(sp.name, sp.nameEn);
  const [boss] = chu === 'ok' ? await db.select({ name: users.name }).from(users).where(eq(users.id, p.ownerId!)) : [];
  const short = (n: string) => { const a = n.trim().split(/\s+/); return a.length > 1 ? `${a.at(-1)} ${a[0][0]}.` : a[0]; };
  const facts = ([[L.shop, s.workshop.name], [L.by, s.artisan?.name], [L.village, s.workshop.village], [L.made, day(s.madeOn)], [L.serial, p.serial], [L.no, showCode(p.code)]] as [string, string | number | null | undefined][]).filter(([, x]) => x);
  return (
    <LangProvider lang={F.lang}><main lang={F.lang} className="pass">
        {one(q.nhan) && mine && <p className="msg ok" role="status">{t('Món đồ đã vào tủ đồ của bạn.', 'This piece is now in your collection.')}</p>}
        {chu === 'ok' && <div className="verdict ok" role="status"><span className="mk"><Icon n="user" /></span><div><b>{t(`${short(boss.name)} đang đứng tên ${name}, số ${p.serial}`, `${short(boss.name)} is the registered owner of ${name}, no. ${p.serial}`)}</b>{t('Mã do chính chủ mở, xác nhận lúc ', 'The code was opened by the owner. Confirmed at ')}{when(new Date())}. {t('Nhờ họ sang tên cho bạn ngay lúc mua.', 'Ask them to transfer it as you buy.')}</div></div>}
        {chu === 'old' && <div className="verdict warn" role="status"><span className="mk"><Icon n="warn" /></span><div><b>{t('Mã xác nhận chủ đã hết hiệu lực', 'This proof of ownership has expired')}</b>{t('Mã có hiệu lực 10 phút. Nhờ người bán mở mã mới ngay trước mặt bạn.', 'It is valid for 10 minutes. Ask the seller to open a new one in front of you.')}</div></div>}
        {chu === 'bad' && <div className="verdict bad" role="alert"><span className="mk"><Icon n="cross" /></span><div><b>{t('Mã này không phải của chủ món đồ', 'This code does not belong to the owner')}</b>{t('Người đưa mã không đứng tên món này, hoặc mã đã bị sửa. Đừng trả tiền.', 'The person showing it is not the registered owner, or the code was altered. Do not pay.')}</div></div>}
        {p.workshop.status === 'suspended' && <div className="verdict warn" role="status"><span className="mk"><Icon n="warn" /></span><div><b>{t(`CHẠM đang tạm khóa ${s.workshop.name}`, `CHẠM has suspended ${s.workshop.name}`)}</b>{t('Hồ sơ của món này vẫn giữ nguyên. Cần hỏi thêm thì nhắn CHẠM.', 'The record of this piece is unchanged. Contact CHẠM if you have questions.')}</div></div>}
        <section className={`seal ${v.k}`} role="status"><span className="mk"><Icon n={v.icon} s={34} /></span><div><h1>{v[en ? 'en' : 'vi'][0]}</h1><p>{p.status === 'recalled' && p.recallNote ? p.recallNote : v[en ? 'en' : 'vi'][1]}</p></div></section>
        <section className="what"><span className="im"><Photo id={sp.images[0]} craft={sp.craft} alt="" eager /></span><h2>{name}</h2>
          <dl>{facts.map(([a, b]) => <div key={a}><dt>{a}</dt><dd className="num">{b}</dd></div>)}<ScanCount code={p.code} k={one(q.k)} c={one(q.c) === '1'} n={seen.n} nfc={seen.nfc} /></dl></section>
        <div className="stack" id="chu">
          {mine ? <><p className="b">{t('Món này đứng tên bạn', 'This piece is in your name')}</p><ProofSheet id={p.id} /><GiftSheet id={p.id} name={name} /></>
            : p.ownerId ? <div className="between"><p className="b">{t('Món này đã có chủ', 'This piece has an owner')}</p>{u && <ActButton action={askTransfer} hidden={{ code: p.code }} className="btn alt sm">{t('Nhờ sang tên', 'Ask for a transfer')}</ActButton>}</div>
            : p.status !== 'active' ? null
            : u ? <><Sheet title={t('Nhận món này', 'Claim this piece')} trigger={t('Nhận món này', 'Claim this piece')} className="btn full"><Form action={claim} hidden={{ code: p.code }}><Field label={t('Mã sở hữu, 6 ký tự', 'Claim code, 6 characters')} name="claim" hint={t('In trên mảnh giấy trong hộp.', 'On the slip inside the box.')} autoCapitalize="characters" autoComplete="off" maxLength={8} /><Submit busy={t('Đang kiểm tra…', 'Checking…')}>{t('Đưa vào tủ đồ của tôi', 'Add to my collection')}</Submit></Form>
                {asked[0]?.status !== 'open' && <>{asked[0]?.status === 'rejected' && <p className="msg warn"><b>{t('Xưởng chưa xác nhận', 'Not confirmed')}</b>{asked[0].answer}</p>}<Sheet title={t('Mất mã sở hữu', 'Lost the claim code')} trigger={t('Mất hộp, mất mã?', 'Lost the box or the code?')} className="link small ghostb"><p>{t('Gửi ảnh món đồ và hóa đơn. Xưởng đối chiếu rồi xác nhận.', 'Send a photo of the piece and the receipt. The workshop checks and confirms.')}</p><Form action={askClaim} hidden={{ code: p.code }}><Images name="image" max={1} label={t('Ảnh món đồ hoặc hóa đơn', 'Photo of the piece or receipt')} /><Field label={t('Bạn mua ở đâu, khi nào?', 'Where and when did you buy it?')} name="note" area rows={3} maxLength={600} /><Submit>{t('Gửi cho xưởng', 'Send to the workshop')}</Submit></Form></Sheet></>}</Sheet>{asked[0]?.status === 'open' && <p className="msg info">{t('Xưởng đã nhận yêu cầu của bạn, đang chờ xem.', 'The workshop has your request and will reply.')}</p>}</>
            : <Link className="btn full" href={`/dang-nhap?tiep=/p/${p.code}`}>{t('Nhận món này', 'Claim this piece')}</Link>}
          <Link className="btn alt full" href={`/p/${p.code}/tim-hieu`}>{t('Tìm hiểu món này', 'Learn about this piece')}</Link></div>
        <p className="end"><Link className="link" href={`/bao-cao?ma=${p.code}`}>{t('Báo tem đáng ngờ', 'Report this tag')}</Link>{staff > 0 && <Link className="link" href={`/xuong/${p.workshop.slug}/ho-chieu/${p.code}`}>{t('Quản lý món này', 'Manage this piece')}</Link>}</p>
    </main></LangProvider>
  );
}
