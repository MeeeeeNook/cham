import 'server-only';
import { and, eq, gt, isNotNull, isNull, sql } from 'drizzle-orm';
import { db, guestReplyMail, inquiries, workshops, type Tx } from '@/db';
import { hit } from './limit';
import { sendMail } from './mail';
import { sha, token } from './util';
import { guestEmail, guestMailLink, guestMailOrigin, guestTokenValid } from './guest-mail-policy';
import type { Lang } from './fmt';

export const guestMailEnabled = () => Boolean(guestMailOrigin(process.env));
const day = 86400;
const expiry = () => new Date(Date.now() + day * 1000);
const langText = (lang: Lang, vi: string, en: string) => lang === 'en' ? en : vi;
const addressHash = (email: string) => sha(email.toLowerCase());
type Prepared = { address: string; lang: Lang; verify: string; stop: string };
export async function allowGuestVerification(email: string, ip: string) {
  return await hit(`guest-mail-verify-ip:${sha(ip)}`, 3, day) &&
    await hit(`guest-mail-verify-email:${addressHash(email)}`, 2, day) &&
    await hit('guest-mail-verify-global', 50, day);
}
export async function prepareGuestMail(tx: Tx, inquiryId: string, address: string, lang: Lang): Promise<Prepared> {
  const verify = token(), stop = token();
  await tx.insert(guestReplyMail).values({ inquiryId, lang, addressHash: addressHash(address), verifyHash: sha(verify), stopHash: sha(stop), expiresAt: expiry() });
  return { address, lang, verify, stop };
}
export async function sendGuestVerification(m: Prepared) {
  const origin = guestMailOrigin(process.env);
  if (!origin) return false;
  const verify = guestMailLink(origin, 'confirm', m.verify), stop = guestMailLink(origin, 'stop', m.stop);
  return sendMail(m.address, langText(m.lang, 'Xác nhận nhận trả lời từ CHẠM', 'Confirm your CHẠM reply notification'),
    langText(m.lang, `Bạn đã chọn nhận một email khi xưởng trả lời tin nhắn trên CHẠM. Xác nhận trong 24 giờ:\n${verify}\n\nNếu không yêu cầu, hãy bỏ qua hoặc hủy:\n${stop}`, `You requested one email when a workshop replies to your message on CHẠM. Confirm within 24 hours:\n${verify}\n\nIf you did not request this, ignore it or cancel:\n${stop}`), { private: true });
}

/** Atomically reserve the ONLY notification before sending. Never retry ambiguous network failures. */
export async function notifyGuestReply(id: string): Promise<'sent' | 'none' | 'failed'> {
  const origin = guestMailOrigin(process.env);
  if (!origin) return 'none';
  try {
    const read = token();
    // Keep the original opt-out valid by not replacing its token. Notification link can also stop using its read token.
    const [m] = await db.update(guestReplyMail).set({ claimedAt: new Date(), readHash: sha(read), readExpiresAt: new Date(Date.now() + 30 * day * 1000) })
      .where(and(eq(guestReplyMail.inquiryId, id), isNotNull(guestReplyMail.confirmedAt), isNull(guestReplyMail.stoppedAt), isNull(guestReplyMail.claimedAt),
        gt(guestReplyMail.expiresAt, new Date()), sql`exists (select 1 from ${inquiries} i join ${workshops} w on w.id=i.workshop_id where i.id=${guestReplyMail.inquiryId} and i.user_id is null and i.status='answered' and i.reply<>'' and w.status='approved' and not w.demo)`)).returning();
    if (!m) return 'none';
    const [q] = await db.select({ contact: inquiries.contact }).from(inquiries).where(eq(inquiries.id, id));
    const email = guestEmail(q?.contact ?? '');
    if (!email || addressHash(email) !== m.addressHash) return 'failed';
    if (!(await hit(`guest-mail-reply-email:${m.addressHash}`, 4, day)) || !(await hit('guest-mail-reply-global', 50, day))) return 'failed';
    // Last check for an opt-out that arrived while reserving a rate-limit slot.
    const [current] = await db.select({ stopped: guestReplyMail.stoppedAt }).from(guestReplyMail).where(eq(guestReplyMail.inquiryId, id));
    if (!current || current.stopped) return 'none';
    const link = guestMailLink(origin, 'read', read);
    const ok = await sendMail(email, langText(m.lang, 'Bạn có trả lời mới trên CHẠM', 'You have a workshop reply on CHẠM'),
      langText(m.lang, `Xưởng đã phản hồi. Xem riêng câu trả lời trong 30 ngày:\n${link}\n\nĐây là thông báo duy nhất cho yêu cầu này. Bạn có thể tắt thông báo và quyền xem đường dẫn tại trang trên.`, `The workshop has replied. View the reply privately within 30 days:\n${link}\n\nThis is the only notification for this inquiry. You can disable notifications and link access on that page.`), { private: true });
    if (!ok) return 'failed';
    await db.update(guestReplyMail).set({ deliveredAt: new Date() }).where(eq(guestReplyMail.inquiryId, id));
    return 'sent';
  } catch { return 'failed'; }
}
export async function confirmGuestMail(raw: unknown) {
  if (!guestMailEnabled() || !guestTokenValid(raw)) return false;
  const [m] = await db.update(guestReplyMail).set({ confirmedAt: new Date(), verifyHash: null, expiresAt: new Date(Date.now() + 30 * day * 1000) }).where(and(
    eq(guestReplyMail.verifyHash, sha(raw)), isNull(guestReplyMail.confirmedAt), isNull(guestReplyMail.stoppedAt), gt(guestReplyMail.expiresAt, new Date()),
    sql`exists (select 1 from ${inquiries} i join ${workshops} w on w.id=i.workshop_id where i.id=${guestReplyMail.inquiryId} and i.user_id is null and w.status='approved' and not w.demo)`)).returning({ id: guestReplyMail.inquiryId });
  if (!m) return false;
  await notifyGuestReply(m.id);
  return true;
}
export async function stopGuestMail(raw: unknown) {
  if (!guestTokenValid(raw)) return false;
  const [m] = await db.update(guestReplyMail).set({ stoppedAt: new Date(), verifyHash: null, readHash: null }).where(and(isNull(guestReplyMail.stoppedAt),
    sql`(${guestReplyMail.stopHash}=${sha(raw)} or (${guestReplyMail.readHash}=${sha(raw)} and ${guestReplyMail.readExpiresAt}>now()))`)).returning({ id: guestReplyMail.inquiryId });
  return Boolean(m);
}
export async function readGuestReply(raw: unknown) {
  if (!guestTokenValid(raw)) return null;
  const [r] = await db.select({ reply: inquiries.reply }).from(guestReplyMail).innerJoin(inquiries, eq(inquiries.id, guestReplyMail.inquiryId))
    .innerJoin(workshops, eq(workshops.id, inquiries.workshopId)).where(and(eq(guestReplyMail.readHash, sha(raw)), isNotNull(guestReplyMail.confirmedAt),
      isNull(guestReplyMail.stoppedAt), gt(guestReplyMail.readExpiresAt, new Date()), isNull(inquiries.userId),
      eq(inquiries.status, 'answered'), eq(workshops.status, 'approved'), eq(workshops.demo, false)));
  return r?.reply || null;
}
