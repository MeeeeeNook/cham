import Link from 'next/link';
import { and, eq, gt, isNull } from 'drizzle-orm';
import { acceptTransfer } from '@/actions/buyer';
import { Form, Submit } from '@/components/client';
import { Bar, Empty, Photo } from '@/components/ui';
import { db, passports, transfers, users } from '@/db';
import { getUser } from '@/lib/auth';
import { sha } from '@/lib/util';
import { getF, meta } from '@/lib/lang';
export const generateMetadata = meta('Nhận món đồ', 'Accept a piece', { robots: { index: false } });
export default async function Page({ params }: { params: Promise<{ token: string }> }) {
  const { t, c } = await getF();
  const { token } = await params;
  const [g] = await db.select({ msg: transfers.message, from: users.name, p: passports.snapshot }).from(transfers).innerJoin(passports, eq(passports.id, transfers.passportId)).innerJoin(users, eq(users.id, transfers.fromUser)).where(and(eq(transfers.id, sha(token)), isNull(transfers.usedAt), gt(transfers.expiresAt, new Date())));
  if (!g) return <main className="page"><Bar title={t('Nhận món đồ', 'Accept a piece')} back="/kham-pha" /><Empty title={t('Đường dẫn không còn dùng được', 'This link no longer works')} text={t('Có thể đã có người nhận hoặc quá 7 ngày. Nhờ người gửi tạo lại.', 'Someone may have accepted it, or 7 days have passed. Ask the sender for a new one.')} /></main>;
  const u = await getUser();
  return <main className="page"><Bar title={t('Có người chuyển đồ cho bạn', 'Someone is passing you a piece')} back="/kham-pha" /><div className="stack"><div className="card flush"><div style={{ aspectRatio: '4/3' }} className="thumb"><Photo id={g.p.product.images[0]} craft={g.p.product.craft} eager /></div><div style={{ padding: 16 }} className="stack s"><h2>{c(g.p.product.name, g.p.product.nameEn)}</h2><p className="muted">{g.p.workshop.name}</p><p>{t('Từ', 'From')} <b className="b">{g.from}</b></p>{g.msg && <p className="msg info pre">{g.msg}</p>}</div></div>
    {u ? <Form action={acceptTransfer} hidden={{ token }}><Submit busy={t('Đang nhận…', 'Accepting…')}>{t('Nhận vào tủ đồ của tôi', 'Add to my collection')}</Submit></Form> : <><p>{t('Tạo tài khoản hoặc đăng nhập để đứng tên món đồ này.', 'Create an account or sign in to own this piece.')}</p><Link className="btn" href={`/dang-nhap?tiep=/nhan-qua/${token}`}>{t('Đăng nhập để nhận', 'Sign in to accept')}</Link></>}</div></main>;
}
