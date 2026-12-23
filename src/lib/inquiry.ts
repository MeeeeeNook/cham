import 'server-only';
import { realAdminWhere } from './admin-role-db';
import { and, eq } from 'drizzle-orm';
import { db, inquiries, members, products, users, workshops } from '@/db';
import type { User } from './auth';
import { L } from './fmt';
import { clientIp } from './auth';
import { getLang } from './lang';
import { allowGuestVerification, guestMailEnabled, prepareGuestMail, sendGuestVerification } from './guest-mail';
import { guestEmail } from './guest-mail-policy';
import { today } from './format';
import { notify } from './notify';
import { int, mustId, Oops, str } from './util';

type Sender = Pick<User, 'id' | 'email' | 'phone'> | null;

/** Validate the public route's target and atomically save the question and internal notices. */
export async function sendInquiry(fd: FormData, u: Sender) {
  const workshopId = mustId(fd, 'workshop'), k = String(fd.get('kind'));
  const kind = k === 'visit' || k === 'wholesale' ? k : 'question' as const;
  // The optional product is absent on a workshop-level inquiry. If supplied,
  // it must be exactly one UUID; malformed IDs cannot silently become null.
  if (fd.getAll('product').length > 1) throw new Oops(L('Chọn đúng một sản phẩm.', 'Choose exactly one product.'));
  const productId = fd.has('product') ? mustId(fd, 'product') : null;
  const visitOn = kind === 'visit' ? str(fd, 'visitOn', 'ngày đến', { required: true }) : null;
  if (visitOn && (!/^\d{4}-\d{2}-\d{2}$/.test(visitOn) || visitOn < today())) throw new Oops(L('Ngày đến chưa đúng. Chọn từ hôm nay trở đi.', 'Please choose a date from today onwards.'));
  const contact = str(fd, 'contact', 'số điện thoại hoặc email', { max: 120, required: kind !== 'question' || !u });
  const message = str(fd, 'message', 'nội dung', { required: true, min: 5, max: 1500 });
  const name = str(fd, 'name', 'họ tên', { required: true, max: 80 });
  const people = kind === 'visit' ? int(fd, 'people', 'số người', { min: 1, max: 200 }) : null;
  const optIn = !u && fd.get('replyEmail') === '1';
  const email = optIn ? guestEmail(contact) : null;
  if (optIn && (!guestMailEnabled() || !email)) throw new Oops(L('Để nhận email trả lời, nhập một địa chỉ email hợp lệ hoặc bỏ chọn nhận email.', 'To receive a reply email, enter a valid email address or uncheck email notification.'));
  if (email && !(await allowGuestVerification(email, await clientIp()))) throw new Oops(L('Tạm hết lượt xác nhận email. Bỏ chọn nhận email để gửi tin ngay.', 'Email confirmation limit reached. Uncheck email notification to send the inquiry now.'));
  const lang = email ? await getLang() : 'vi';
  const prepared = await db.transaction(async (tx) => {
    // Share locks preserve the checked approval and ownership until commit.
    const [w] = await tx.select().from(workshops).where(and(eq(workshops.id, workshopId), eq(workshops.status, 'approved'))).for('share');
    if (w?.demo && optIn) throw new Oops(L('Xưởng minh họa không gửi email.', 'Demo workshops do not send email.'));
    if (!w) throw new Oops(L('Xưởng này tạm thời không nhận tin.', 'This workshop is not taking messages right now.'));
    if (productId) {
      const [p] = await tx.select({ id: products.id }).from(products)
        .where(and(eq(products.id, productId), eq(products.workshopId, workshopId), eq(products.status, 'active'))).for('share');
      if (!p) throw new Oops(L('Sản phẩm này không còn hiển thị ở xưởng đã chọn. Tải lại trang rồi thử lại.', 'This product is no longer visible at the selected workshop. Reload the page and try again.'));
    }
    const [inserted] = await tx.insert(inquiries).values({ workshopId, productId, userId: u?.id, kind, name, contact: contact || u?.phone || u?.email || '', message, visitOn, people }).returning({ id: inquiries.id });
    const staff = await tx.select({ id: members.userId }).from(members).where(eq(members.workshopId, workshopId));
    const managers = w.demo ? await tx.select({ id: users.id }).from(users).where(realAdminWhere()) : [];
    await notify([...staff, ...managers].map(r => r.id), { title: { question: L('Có câu hỏi mới', 'New question'), visit: L('Có người xin đến thăm xưởng', 'New visit request'), wholesale: L('Có người hỏi mua số lượng lớn', 'New wholesale request') }[kind], body: message.slice(0, 120), href: `/xuong/${w.slug}/khach-hoi` }, tx);
    return email ? prepareGuestMail(tx, inserted.id, email, lang) : null;
  });
  if (prepared) {
    const sent = await sendGuestVerification(prepared);
    return { ok: sent ? L('Đã gửi cho xưởng. Mở email xác nhận trong 24 giờ để nhận một thông báo khi xưởng trả lời.', 'Sent to the workshop. Confirm your email within 24 hours to receive one notification when they reply.') : L('Đã gửi cho xưởng, nhưng chưa gửi được email xác nhận. Xưởng vẫn có thể liên hệ theo thông tin bạn để lại.', 'Sent to the workshop, but the confirmation email could not be sent. The workshop can still contact you using your details.') };
  }
  return { ok: kind === 'visit' ? L('Đã gửi. Xưởng sẽ liên hệ để chốt giờ.', 'Sent. The workshop will contact you to confirm a time.') : u ? L('Đã gửi cho xưởng. Trả lời sẽ hiện ở mục Tin nhắn và yêu cầu.', 'Sent. The answer will appear under Messages and requests.') : L('Đã gửi cho xưởng. Xưởng sẽ liên hệ theo số hoặc email bạn để lại.', 'Sent. The workshop will reply to the phone number or email you left.') };
}
