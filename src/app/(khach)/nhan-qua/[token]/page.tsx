import Link from 'next/link';
import { and, eq, gt, isNull } from 'drizzle-orm';
import { acceptTransfer } from '@/actions/buyer';
import { Form, Submit } from '@/components/client';
import { Bar, Empty, Photo } from '@/components/ui';
import { db, passports, transfers, users } from '@/db';
import { getUser } from '@/lib/auth';
import { riskOf, showCode } from '@/lib/passport';
import { sha } from '@/lib/util';
import { getF, meta } from '@/lib/lang';
export const generateMetadata = meta('Nhận món đồ', 'Accept a piece', { robots: { index: false } });
export default async function Page({ params }: { params: Promise<{ token: string }> }) {
  const { t, c } = await getF();
  const { token } = await params;
  const [g] = await db.select({ msg: transfers.message, kind: transfers.kind, code: passports.code, serial: passports.serial, status: passports.status, id: passports.id, from: users.name, p: passports.snapshot }).from(transfers).innerJoin(passports, eq(passports.id, transfers.passportId)).innerJoin(users, eq(users.id, transfers.fromUser)).where(and(eq(transfers.id, sha(token)), isNull(transfers.usedAt), gt(transfers.expiresAt, new Date())));
  if (!g) return <main className="page"><Bar title={t('Nhận món đồ', 'Accept a piece')} back="/" /><Empty title={t('Đường dẫn không còn dùng được', 'This link no longer works')} text={t('Có thể đã có người nhận hoặc quá 7 ngày. Nhờ người gửi tạo lại.', 'Someone may have accepted it, or 7 days have passed. Ask the sender for a new one.')} /></main>;
  const u = await getUser(), risk = await riskOf(g.id), dead = g.status !== 'active';
  return <main className="page"><Bar title={t('Có người chuyển đồ cho bạn', 'Someone is passing you a piece')} back="/" /><div className="stack"><div className="card flush"><div style={{ aspectRatio: '4/3' }} className="thumb"><Photo id={g.p.product.images[0]} craft={g.p.product.craft} eager /></div><div style={{ padding: 16 }} className="stack s"><h2>{c(g.p.product.name, g.p.product.nameEn)}</h2><p className="muted">{t(`Chiếc số ${g.serial}, số hộ chiếu ${showCode(g.code)}`, `Piece no. ${g.serial}, passport ${showCode(g.code)}`)}</p><p className="muted">{g.p.workshop.name}. <Link className="link" href={`/p/${g.code}`}>{t('Xem hộ chiếu', 'See the passport')}</Link></p><p>{t('Từ', 'From')} <b className="b">{g.from}</b></p>{g.msg && <p className="msg info pre">{g.msg}</p>}</div></div>
    {dead ? <p className="msg err"><b>{t('Hộ chiếu này đã bị thu hồi', 'This passport was recalled')}</b>{t('Xưởng đã khóa tem này. Đừng nhận hay trả tiền, hãy hỏi xưởng trước.', 'The workshop has blocked this tag. Do not accept or pay; ask the workshop first.')}</p> : <>
    {risk.watch && <p className="msg warn"><b>{t('Tem này đang bị quét ở nhiều nơi', 'This tag is being scanned in many places')}</b>{t('Có thể đã bị chép. So kỹ món đồ với ảnh trong hộ chiếu.', 'It may have been copied. Compare the piece closely with the photos in the passport.')}</p>}
    {g.kind === 'sale' && <p className="msg info">{t('Đây là giao dịch bán lại. Kiểm tra món đồ và người bán; thỏa thuận giao nhận, thanh toán an toàn. Đừng chuyển tiền chỉ vì có đường dẫn sang tên. CHẠM không giữ tiền hộ, không bảo lãnh giao dịch.', 'This is a resale. Check the piece and seller, and agree on safe delivery and payment. Do not pay on the strength of a transfer link alone. CHẠM does not hold funds in escrow or guarantee the transaction.')}</p>}
    {u ? <Form action={acceptTransfer} hidden={{ token }}><Submit busy={t('Đang nhận…', 'Accepting…')}>{t('Nhận vào tủ đồ của tôi', 'Add to my collection')}</Submit></Form> : <><p>{t('Tạo tài khoản hoặc đăng nhập để nhận bản ghi món đồ trên CHẠM.', 'Create an account or sign in to accept this piece’s registration on CHẠM.')}</p><Link className="btn" href={`/dang-nhap?tiep=/nhan-qua/${token}`}>{t('Đăng nhập để nhận', 'Sign in to accept')}</Link></>}</>}</div></main>;
}
