import type { ReactNode } from 'react';
import { and, desc, eq } from 'drizzle-orm';
import { ask } from '@/actions/community';
import { db, inquiries } from '@/db';
import { getUser } from '@/lib/auth';
import { today } from '@/lib/format';
import { getF } from '@/lib/lang';
import { Field, Form, Sheet, Submit } from './client';

export async function AskSheet({ workshop, product, kind = 'question', trigger, className }: { workshop: string; product?: string; kind?: 'question' | 'visit' | 'wholesale'; trigger: ReactNode; className?: string }) {
  const { t } = await getF(), u = await getUser();
  const T = { question: [t('Hỏi xưởng', 'Ask the workshop'), t('Bạn muốn hỏi gì?', 'What would you like to know?')], visit: [t('Đặt lịch thăm xưởng', 'Plan a visit'), t('Bạn muốn xem hay làm thử gì?', 'What would you like to see or try?')], wholesale: [t('Hỏi mua số lượng lớn', 'Wholesale request'), t('Bạn cần món nào, bao nhiêu, giao đi đâu, khi nào?', 'Which pieces, how many, shipped to which country, by when?')] }[kind];
  return <Sheet title={T[0]} trigger={trigger} className={className}><Form action={ask} hidden={{ workshop, kind, ...(product ? { product } : {}) }} reset>
    {kind === 'visit' && <div className="two"><Field label={t('Ngày đến', 'Date')} name="visitOn" type="date" min={today()} /><Field label={t('Số người', 'People')} name="people" inputMode="numeric" defaultValue="2" /></div>}
    <Field label={T[1]} name="message" area rows={4} maxLength={1500} /><Field label={kind === 'wholesale' ? t('Tên bạn, tên công ty', 'Your name and company') : t('Tên bạn', 'Your name')} name="name" defaultValue={u?.guest ? '' : u?.name} autoComplete="name" /><Field label={t('Số điện thoại hoặc email', 'Phone or email')} name="contact" optional={kind === 'question' && !!u} defaultValue={u?.phone ?? (u?.guest ? '' : u?.email ?? '')} hint={t('Chỉ xưởng nhìn thấy.', 'Only the workshop sees this.')} /><Submit>{t('Gửi cho xưởng', 'Send')}</Submit></Form></Sheet>;
}
/** Câu hỏi xưởng đã trả lời và cho hiện công khai. */
export async function Answers({ workshop, product }: { workshop: string; product?: string }) {
  const { t, day, en } = await getF(), viet = (s: string) => /[ăâđêôơưạảấầẩẫậắằẳẵặẹẻẽếềểễệỉịọỏốồổỗộớờởỡợụủứừửữựỳỵỷỹ]/i.test(s);
  const qs = await db.select().from(inquiries).where(and(eq(inquiries.workshopId, workshop), product ? eq(inquiries.productId, product) : undefined, eq(inquiries.shown, true), eq(inquiries.kind, 'question'), eq(inquiries.status, 'answered'))).orderBy(desc(inquiries.answeredAt)).limit(12);
  return qs.length ? <ul className="qa">{qs.map((q) => <li key={q.id}><p className="q">{q.message}</p><p className="a">{q.reply}</p><p className="m">{q.name}, {day(q.createdAt)}{en && viet(`${q.message} ${q.reply}`) && <>. <a className="link" target="_blank" rel="noreferrer" href={`https://translate.google.com/?sl=vi&tl=en&op=translate&text=${encodeURIComponent(`${q.message}\n\n${q.reply}`)}`}>Translate</a></>}</p></li>)}</ul> : <p className="muted">{t('Chưa có câu hỏi nào. Bạn hỏi trước đi, xưởng sẽ trả lời ngay tại đây.', 'No questions yet. Ask the first one and the workshop will answer here.')}</p>;
}
