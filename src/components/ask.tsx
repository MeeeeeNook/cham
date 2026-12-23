import type { ReactNode } from 'react';
import { and, desc, eq, inArray, isNull, or } from 'drizzle-orm';
import { ask } from '@/actions/community';
import { db, inquiries, products, workshops } from '@/db';
import { getUser } from '@/lib/auth';
import { guestMailEnabled } from '@/lib/guest-mail';
import { today } from '@/lib/format';
import { getF } from '@/lib/lang';
import { live } from '@/lib/query';
import { sourceHash } from '@/lib/public-translation';
import { Field, Form, Sheet, Submit } from './client';
import { PublicTranslation } from './public-translation';

export async function AskSheet({ workshop, product, kind = 'question', trigger, className }: { workshop: string; product?: string; kind?: 'question' | 'visit' | 'wholesale'; trigger: ReactNode; className?: string }) {
  const { t } = await getF(), u = await getUser();
  const canMail = !u && guestMailEnabled() && (await db.select({ id: workshops.id }).from(workshops).where(and(eq(workshops.id, workshop), eq(workshops.demo, false), eq(workshops.status, 'approved')))).length > 0;
  const T = { question: [t('Hỏi xưởng', 'Ask the workshop'), t('Bạn muốn hỏi gì?', 'What would you like to know?')], visit: [t('Đặt lịch thăm xưởng', 'Plan a visit'), t('Bạn muốn xem hay làm thử gì?', 'What would you like to see or try?')], wholesale: [t('Hỏi mua số lượng lớn', 'Wholesale request'), t('Bạn cần món nào, bao nhiêu, giao đi đâu, khi nào?', 'Which pieces, how many, shipped to which country, by when?')] }[kind];
  return <Sheet title={T[0]} trigger={trigger} className={className}><Form action={ask} hidden={{ workshop, kind, ...(product ? { product } : {}) }} reset>
    {kind === 'visit' && <div className="two"><Field label={t('Ngày đến', 'Date')} name="visitOn" type="date" min={today()} /><Field label={t('Số người', 'People')} name="people" inputMode="numeric" defaultValue="2" /></div>}
    <Field label={T[1]} name="message" area rows={4} maxLength={1500} /><Field label={kind === 'wholesale' ? t('Tên bạn, tên công ty', 'Your name and company') : t('Tên bạn', 'Your name')} name="name" defaultValue={u?.guest ? '' : u?.name} autoComplete="name" /><Field label={t('Số điện thoại hoặc email', 'Phone or email')} name="contact" optional={kind === 'question' && !!u} defaultValue={u?.phone ?? (u?.guest ? '' : u?.email ?? '')} hint={t('Chỉ xưởng nhìn thấy.', 'Only the workshop sees this.')} />{canMail && <label className="opt"><input type="checkbox" name="replyEmail" value="1" /><span>{t('Nhận một email khi xưởng trả lời', 'Email me once when the workshop replies')}<br /><span className="small muted">{t('Nhập email vào ô liên hệ. Bạn sẽ cần xác nhận email trước; không nhận quảng cáo. Có thể hủy bất cứ lúc nào bằng đường dẫn xác nhận.', 'Enter an email in the contact field. Confirm it first; no marketing. Cancel using the confirmation link.')}</span></span></label>}<Submit>{t('Gửi cho xưởng', 'Send')}</Submit></Form></Sheet>;
}
/** Câu hỏi xưởng đã trả lời và cho hiện công khai. */
export async function Answers({ workshop, product }: { workshop: string; product?: string }) {
  const { t, day, en } = await getF();
  const qs = await db.select({ id: inquiries.id, name: inquiries.name, message: inquiries.message, reply: inquiries.reply, createdAt: inquiries.createdAt }).from(inquiries).where(and(eq(inquiries.workshopId, workshop), inArray(inquiries.workshopId, live()), or(isNull(inquiries.productId), inArray(inquiries.productId, db.select({ id: products.id }).from(products).where(and(eq(products.status, 'active'), eq(products.workshopId, workshop))))), product ? eq(inquiries.productId, product) : undefined, eq(inquiries.shown, true), eq(inquiries.kind, 'question'), eq(inquiries.status, 'answered'))).orderBy(desc(inquiries.answeredAt)).limit(12);
  return qs.length ? <ul className="qa">{qs.map((q) => <li key={q.id}><p className="q">{q.message}</p><p className="a">{q.reply}</p><p className="m">{q.name}, {day(q.createdAt)}</p>{en && <PublicTranslation key={sourceHash({ question: q.message, answer: q.reply })} target={{ kind: 'inquiry', id: q.id, parentId: workshop, productId: product }} />}</li>)}</ul> : <p className="muted">{t('Chưa có câu hỏi nào. Bạn hỏi trước đi, xưởng sẽ trả lời ngay tại đây.', 'No questions yet. Ask the first one and the workshop will answer here.')}</p>;
}
