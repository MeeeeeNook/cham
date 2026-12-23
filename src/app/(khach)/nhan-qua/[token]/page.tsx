import Link from 'next/link';
import { and, eq, gt, isNull } from 'drizzle-orm';
import { acceptTransfer } from '@/actions/buyer';
import { Form, Submit } from '@/components/client';
import { Bar, Empty, Photo } from '@/components/ui';
import { db, passports, transfers, users } from '@/db';
import { getUser } from '@/lib/auth';
import { sha } from '@/lib/util';
export const metadata = { title: 'Nhận món đồ', robots: { index: false } };
export default async function Page({ params }: { params: Promise<{ token: string }> }) {
  const { token } = await params;
  const [t] = await db.select({ msg: transfers.message, from: users.name, p: passports.snapshot }).from(transfers).innerJoin(passports, eq(passports.id, transfers.passportId)).innerJoin(users, eq(users.id, transfers.fromUser)).where(and(eq(transfers.id, sha(token)), isNull(transfers.usedAt), gt(transfers.expiresAt, new Date())));
  if (!t) return <main className="page"><Bar title="Nhận món đồ" back="/kham-pha" /><Empty title="Đường dẫn không còn dùng được" text="Có thể đã có người nhận hoặc quá 7 ngày. Nhờ người gửi tạo lại." /></main>;
  const u = await getUser();
  return <main className="page"><Bar title="Có người chuyển đồ cho bạn" back="/kham-pha" /><div className="stack"><div className="card flush"><div style={{ aspectRatio: '4/3' }} className="thumb"><Photo id={t.p.product.images[0]} craft={t.p.product.craft} eager /></div><div style={{ padding: 16 }} className="stack s"><h2>{t.p.product.name}</h2><p className="muted">{t.p.workshop.name}</p><p>Từ <b className="b">{t.from}</b></p>{t.msg && <p className="msg info pre">{t.msg}</p>}</div></div>
    {u ? <Form action={acceptTransfer} hidden={{ token }}><Submit busy="Đang nhận…">Nhận vào tủ đồ của tôi</Submit></Form> : <><p>Tạo tài khoản hoặc đăng nhập để đứng tên món đồ này.</p><Link className="btn" href={`/dang-nhap?tiep=/nhan-qua/${token}`}>Đăng nhập để nhận</Link></>}</div></main>;
}
