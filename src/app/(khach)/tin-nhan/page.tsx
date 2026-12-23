import Link from 'next/link';
import { desc, eq } from 'drizzle-orm';
import { Bar, Empty, statusKind } from '@/components/ui';
import { claimRequests, db, inquiries, reports } from '@/db';
import { pageUser } from '@/lib/auth';
import { getF, meta } from '@/lib/lang';
import { showCode } from '@/lib/passport';
export const generateMetadata = meta('Tin nhắn và yêu cầu', 'Messages and requests');
const S: Record<string, [string, string]> = { new: ['Chờ trả lời', 'Waiting'], open: ['Đang xem', 'In review'], answered: ['Đã trả lời', 'Answered'], closed: ['Đã xong', 'Closed'], approved: ['Đã đồng ý', 'Approved'], rejected: ['Chưa xác nhận', 'Not confirmed'] };
const K: Record<string, [string, string]> = { question: ['Câu hỏi', 'Question'], visit: ['Lịch thăm', 'Visit'], wholesale: ['Mua số lượng lớn', 'Wholesale'] };
/** Mọi thứ người dùng đã gửi đi: hỏi xưởng, xin lại mã, báo cáo. */
export default async function Page() {
  const { t, c, day, ago } = await getF(), u = await pageUser('/tin-nhan');
  const [qs, cs, rs] = await Promise.all([
    db.query.inquiries.findMany({ where: eq(inquiries.userId, u.id), orderBy: desc(inquiries.createdAt), limit: 100, with: { workshop: { columns: { name: true, slug: true } }, product: { columns: { name: true, nameEn: true } } } }),
    db.query.claimRequests.findMany({ where: eq(claimRequests.userId, u.id), orderBy: desc(claimRequests.createdAt), limit: 50, with: { passport: { columns: { code: true, serial: true, snapshot: true } } } }),
    db.select().from(reports).where(eq(reports.reporterId, u.id)).orderBy(desc(reports.createdAt)).limit(50)]);
  const Tag = ({ s }: { s: string }) => <span className={`tag ${s === 'answered' ? 'ok' : statusKind(s === 'new' || s === 'open' ? 'pending' : s)}`}>{t(...(S[s] ?? ['', '']))}</span>;
  return <main className="page"><Bar title={t('Tin nhắn và yêu cầu', 'Messages and requests')} back="/tai-khoan" /><div className="stack l">
    {qs.length > 0 && <section className="stack"><h2>{t('Hỏi xưởng', 'To workshops')}</h2>{qs.map((q) => <div key={q.id} className="card stack s"><div className="between"><b><Link href={`/nha-ban/${q.workshop.slug}`}>{q.workshop.name}</Link></b><Tag s={q.status} /></div><p className="small muted">{[t(...K[q.kind]), q.product && c(q.product.name, q.product.nameEn), q.visitOn && t(`ngày ${day(q.visitOn)}, ${q.people} người`, `${day(q.visitOn)}, ${q.people} people`), ago(q.createdAt)].filter(Boolean).join(', ')}</p><p className="pre">{q.message}</p>{q.reply && <p className="msg info pre">{q.reply}</p>}{q.status === 'closed' && !q.reply && <p className="small muted">{t('Xưởng ghi là đã liên hệ trực tiếp với bạn.', 'The workshop noted that they contacted you directly.')}</p>}</div>)}</section>}
    {cs.length > 0 && <section className="stack"><h2>{t('Xin lại mã sở hữu', 'Lost claim codes')}</h2><div className="list">{cs.map((r) => <Link key={r.id} href={`/p/${r.passport.code}`}><span className="grow"><b className="b">{c(r.passport.snapshot.product.name, r.passport.snapshot.product.nameEn)}, {t('số', 'no.')} {r.passport.serial}</b><span className="small muted" style={{ display: 'block' }}>{r.answer || ago(r.createdAt)}</span></span><Tag s={r.status} /></Link>)}</div></section>}
    {rs.length > 0 && <section className="stack"><h2>{t('Báo cáo đã gửi', 'Reports')}</h2><div className="list">{rs.map((r) => <div key={r.id}><span className="grow"><b className="b">{r.code ? showCode(r.code) : t('Không kèm mã', 'No code')}</b><span className="small" style={{ display: 'block' }}>{r.resolution || r.detail}</span><span className="small muted">{ago(r.createdAt)}</span></span><Tag s={r.status} /></div>)}</div></section>}
    {!qs.length && !cs.length && !rs.length && <Empty title={t('Chưa gửi gì', 'Nothing here yet')} text={t('Câu hỏi cho xưởng, lịch thăm, yêu cầu cấp lại mã và báo cáo của bạn sẽ nằm ở đây.', 'Your questions to workshops, visit requests, lost-code requests and reports will appear here.')}><Link className="btn" href="/nha-ban">{t('Xem các xưởng', 'Browse workshops')}</Link></Empty>}</div></main>;
}
