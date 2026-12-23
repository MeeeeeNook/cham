'use server';
import { and, count, eq, gt, isNull, ne } from 'drizzle-orm';
import { redirect } from 'next/navigation';
import { db, members, passports, passwordResets, sessions, settings, users, workshops } from '@/db';
import { act } from '@/lib/act';
import { actUser, clientIp, endSession, getSession, origin, safeNext, startSession } from '@/lib/auth';
import { clearLimit, guard } from '@/lib/limit';
import { mailReady, sendMail } from '@/lib/mail';
import { admins, notify } from '@/lib/notify';
import { checkPassword, hashPassword } from '@/lib/password';
import { checkSetupCode, setupKey } from '@/lib/setup';
import { L } from '@/lib/fmt';
import { normEmail, normPhone, Oops, sha, str, token } from '@/lib/util';
import { PROVINCES } from '@/lib/format';

function contact(raw: string) {
  const email = raw.includes('@') ? normEmail(raw) : null;
  const phone = raw.includes('@') ? null : normPhone(raw);
  if (!email && !phone) throw new Oops(L('Số điện thoại hoặc email chưa đúng. Ví dụ: 0912345678.', 'That phone number or email does not look right. Example: 0912345678 or name@example.com.'));
  return { email, phone };
}
function newPassword(fd: FormData, key = 'password') {
  const p = String(fd.get(key) ?? '');
  if (p.length < 8) throw new Oops(L('Mật khẩu cần ít nhất 8 ký tự.', 'Your password needs at least 8 characters.'));
  if (p.length > 200) throw new Oops(L('Mật khẩu dài quá.', 'That password is too long.'));
  if (/^(\d)\1+$|^12345678|^password$|^matkhau/i.test(p)) throw new Oops(L('Mật khẩu này quá dễ đoán. Chọn mật khẩu khác giúp nhé.', 'That password is too easy to guess. Please choose another.'));
  return p;
}
const dup = (e: unknown) => (e as { code?: string; cause?: { code?: string } })?.cause?.code === '23505' || (e as { code?: string })?.code === '23505';

export const register = act(async (fd) => {
  const name = str(fd, 'name', 'họ tên', { required: true, min: 2, max: 80 });
  const c = contact(str(fd, 'contact', 'số điện thoại hoặc email', { required: true }));
  const pw = newPassword(fd);
  if (!fd.get('agree')) throw new Oops(L('Bạn cần đồng ý với điều khoản để tạo tài khoản.', 'Please agree to the terms to create an account.'));
  await guard(`reg:${await clientIp()}`, 20, 3600);
  let id: string;
  try {
    [{ id }] = await db.insert(users).values({ name, ...c, passwordHash: await hashPassword(pw) }).returning({ id: users.id });
  } catch (e) {
    if (dup(e)) throw new Oops(L('Số điện thoại hoặc email này đã có tài khoản. Hãy đăng nhập.', 'This phone number or email already has an account. Please sign in.'));
    throw e;
  }
  await startSession(id);
  redirect(safeNext(fd.get('tiep')));
}, { guest: true });

export const login = act(async (fd) => {
  const c = contact(str(fd, 'contact', 'số điện thoại hoặc email', { required: true }));
  const pw = String(fd.get('password') ?? '');
  const key = `login:${c.email ?? c.phone}`;
  await guard(`login-ip:${await clientIp()}`, 60, 900);
  await guard(key, 8, 900, L('Sai mật khẩu quá nhiều lần. Đợi 15 phút rồi thử lại, hoặc đặt lại mật khẩu.', 'Too many wrong passwords. Wait 15 minutes, or reset your password.'));
  const [u] = await db.select().from(users).where(c.email ? eq(users.email, c.email) : eq(users.phone, c.phone!));
  // Vẫn băm khi không có tài khoản, để thời gian trả lời không lộ ai đã đăng ký.
  const ok = u ? await checkPassword(pw, u.passwordHash) : (await hashPassword(pw), false);
  if (!u || !ok) throw new Oops(L('Số điện thoại, email hoặc mật khẩu chưa đúng.', 'The phone number, email or password is not correct.'));
  if (u.locked) throw new Oops(L('Tài khoản đang bị khóa. Liên hệ CHẠM để được hỗ trợ.', 'This account is locked. Please contact CHẠM.'));
  await clearLimit(key);
  await startSession(u.id);
  redirect(safeNext(fd.get('tiep')));
}, { guest: true });

export const logout = act(async () => { await endSession(); redirect('/dang-nhap'); }, { guest: true });
/** Vào xem thử khu quản lý bằng tài khoản chỉ đọc. */
export const tryPortal = act(async () => {
  const [u] = await db.select({ id: users.id }).from(users).where(eq(users.guest, true)).limit(1);
  const [w] = u ? await db.select({ slug: workshops.slug }).from(members).innerJoin(workshops, eq(workshops.id, members.workshopId)).where(eq(members.userId, u.id)).orderBy(workshops.createdAt).limit(1) : [];
  if (!u || !w) throw new Oops(L('Chưa có xưởng để xem thử. Bạn mở xưởng của mình được luôn.', 'There is no preview workshop right now. You can open your own instead.'));
  await guard(`thu:${await clientIp()}`, 30, 3600);
  await startSession(u.id);
  redirect(`/xuong/${w.slug}`);
}, { guest: true });
export const leavePreview = act(async (fd) => { if ((await getSession())?.user.guest) await endSession(); redirect(safeNext(fd.get('to'))); }, { guest: true });
export const logoutOther = act(async (fd) => {
  const s = await getSession();
  if (!s) throw new Oops(L('Phiên đăng nhập đã hết.', 'Your session has ended.'));
  const one = String(fd.get('sid') ?? '');
  await db.delete(sessions).where(and(eq(sessions.userId, s.user.id), ne(sessions.id, s.sid), one ? eq(sessions.id, one) : undefined));
  return { ok: L('Đã đăng xuất thiết bị khác.', 'Other devices are signed out.') };
});

export const saveProfile = act(async (fd) => {
  const u = await actUser();
  const name = str(fd, 'name', 'họ tên', { required: true, min: 2, max: 80 });
  const rawPhone = str(fd, 'phone', 'số điện thoại'), rawEmail = str(fd, 'email', 'email');
  const phone = rawPhone ? normPhone(rawPhone) : null, email = rawEmail ? normEmail(rawEmail) : null;
  if (rawPhone && !phone) throw new Oops(L('Số điện thoại chưa đúng. Cần 10 số, bắt đầu bằng 0.', 'Please enter a Vietnamese phone number: 10 digits, starting with 0.'));
  if (rawEmail && !email) throw new Oops(L('Email chưa đúng.', 'That email does not look right.'));
  if (!phone && !email) throw new Oops(L('Cần giữ lại số điện thoại hoặc email để đăng nhập.', 'Keep a phone number or an email so you can sign in.'));
  if (phone !== u.phone || email !== u.email) {
    const [me] = await db.select({ h: users.passwordHash }).from(users).where(eq(users.id, u.id));
    await guard(`pw:${u.id}`, 10, 900);
    if (!(await checkPassword(String(fd.get('password') ?? ''), me.h))) throw new Oops(L('Nhập đúng mật khẩu hiện tại để đổi số điện thoại hoặc email.', 'Enter your current password to change your phone number or email.'));
  }
  const province = str(fd, 'province', 'tỉnh thành');
  try {
    await db.update(users).set({ name, phone, email, address: str(fd, 'address', 'địa chỉ', { max: 200 }) || null, province: PROVINCES.includes(province) ? province : null }).where(eq(users.id, u.id));
  } catch (e) { if (dup(e)) throw new Oops(L('Số điện thoại hoặc email này thuộc tài khoản khác.', 'This phone number or email belongs to another account.')); throw e; }
  return { ok: L('Đã lưu.', 'Saved.') };
});

export const changePassword = act(async (fd) => {
  const u = await actUser();
  await guard(`pw:${u.id}`, 10, 900);
  const [me] = await db.select({ h: users.passwordHash }).from(users).where(eq(users.id, u.id));
  if (!(await checkPassword(String(fd.get('current') ?? ''), me.h))) throw new Oops(L('Mật khẩu hiện tại chưa đúng.', 'Your current password is not correct.'));
  const h = await hashPassword(newPassword(fd));
  const s = await getSession();
  await db.update(users).set({ passwordHash: h }).where(eq(users.id, u.id));
  await db.delete(sessions).where(and(eq(sessions.userId, u.id), ne(sessions.id, s!.sid)));
  return { ok: L('Đã đổi mật khẩu. Các thiết bị khác đã được đăng xuất.', 'Password changed. Other devices are signed out.') };
});

export const forgot = act(async (fd) => {
  const c = contact(str(fd, 'contact', 'số điện thoại hoặc email', { required: true }));
  await guard(`forgot:${await clientIp()}`, 8, 3600);
  const [u] = await db.select().from(users).where(c.email ? eq(users.email, c.email) : eq(users.phone, c.phone!));
  if (u && !u.locked) {
    if (u.email && mailReady()) {
      const t = token();
      await db.insert(passwordResets).values({ id: sha(t), userId: u.id, expiresAt: new Date(Date.now() + 3600e3) });
      await sendMail(u.email, 'Đặt lại mật khẩu CHẠM', `Chào ${u.name},\n\nMở đường dẫn sau trong 1 giờ để đặt mật khẩu mới:\n${await origin()}/dat-lai-mat-khau/${t}${safeNext(fd.get('tiep')) === '/' ? '' : `?tiep=${encodeURIComponent(safeNext(fd.get('tiep')))}`}\n\nNếu bạn không yêu cầu, hãy bỏ qua email này.`);
    } else {
      await guard(`forgot-u:${u.id}`, 3, 86400);
      await notify(await admins(), { title: 'Có người quên mật khẩu', body: `${u.name} (${u.phone ?? u.email}) cần đường dẫn đặt lại. Hãy gọi xác minh trước khi gửi.`, href: `/quan-tri/nguoi-dung?q=${encodeURIComponent(u.phone ?? u.email ?? '')}` });
    }
  }
  return { ok: mailReady() && c.email ? L('Nếu email này có tài khoản, đường dẫn đặt lại mật khẩu đang được gửi tới. Kiểm tra cả hộp thư rác.', 'If this email has an account, a reset link is on its way. Check your spam folder too.') : L('Đã ghi nhận. Nếu tài khoản tồn tại, CHẠM sẽ liên hệ xác minh rồi gửi đường dẫn đặt lại mật khẩu.', 'Received. If the account exists, CHẠM will contact you to verify and then send a reset link.') };
}, { guest: true });

export const resetPassword = act(async (fd) => {
  await guard(`reset:${await clientIp()}`, 20, 3600);
  const pw = await hashPassword(newPassword(fd));
  const userId = await db.transaction(async (tx) => {
    const [r] = await tx.update(passwordResets).set({ usedAt: new Date() })
      .where(and(eq(passwordResets.id, sha(String(fd.get('token') ?? ''))), isNull(passwordResets.usedAt), gt(passwordResets.expiresAt, new Date()))).returning();
    if (!r) throw new Oops(L('Đường dẫn này đã hết hạn hoặc đã dùng. Hãy yêu cầu đường dẫn mới.', 'This link has expired or was already used. Please request a new one.'));
    await tx.update(users).set({ passwordHash: pw }).where(eq(users.id, r.userId));
    await tx.delete(sessions).where(eq(sessions.userId, r.userId));
    return r.userId;
  });
  await startSession(userId);
  redirect('/');
}, { guest: true });

export const deleteAccount = act(async (fd) => {
  const u = await actUser();
  await guard(`pw:${u.id}`, 10, 900);
  const [me] = await db.select({ h: users.passwordHash }).from(users).where(eq(users.id, u.id));
  if (!(await checkPassword(String(fd.get('password') ?? ''), me.h))) throw new Oops(L('Mật khẩu chưa đúng.', 'That password is not correct.'));
  const [{ n }] = await db.select({ n: count() }).from(workshops).where(eq(workshops.ownerId, u.id));
  if (n) throw new Oops(L('Bạn đang là chủ một xưởng. Liên hệ CHẠM để chuyển hoặc đóng xưởng trước.', 'You own a workshop. Contact CHẠM to transfer or close it first.'));
  if (u.role === 'admin') throw new Oops('Tài khoản quản trị không tự xóa được.');
  await db.transaction(async (tx) => {
    // Hành trình món đồ cần giữ nguyên, nên xóa thông tin cá nhân thay vì xóa dòng.
    await tx.update(users).set({ name: 'Tài khoản đã xóa', email: null, phone: null, address: null, province: null, locked: true, passwordHash: 'scrypt$AA==$AA==' }).where(eq(users.id, u.id));
    await tx.update(passports).set({ ownerId: null }).where(eq(passports.ownerId, u.id));
    await tx.delete(members).where(eq(members.userId, u.id));
    await tx.delete(sessions).where(eq(sessions.userId, u.id));
  });
  await endSession();
  redirect('/dang-nhap');
});

export const setupAdmin = act(async (fd) => {
  await guard(`setup:${await clientIp()}`, 15, 3600);
  const raw = String(fd.get('token') ?? '').trim();
  const kind = await checkSetupCode(raw);
  if (!kind) throw new Oops('Mã khởi tạo chưa đúng hoặc đã dùng.');
  const name = str(fd, 'name', 'họ tên', { required: true, min: 2, max: 80 });
  const c = contact(str(fd, 'contact', 'số điện thoại hoặc email', { required: true }));
  const [has] = await db.select().from(users).where(c.email ? eq(users.email, c.email) : eq(users.phone, c.phone!));
  // Tài khoản đã có thì phải đúng mật khẩu cũ, để mã mời không chiếm được tài khoản của người khác.
  if (has && (has.locked || !(await checkPassword(String(fd.get('password') ?? ''), has.passwordHash)))) throw new Oops('Số điện thoại hoặc email này đã có tài khoản. Nhập đúng mật khẩu của tài khoản đó để nhận quyền quản trị.');
  const passwordHash = has ? '' : await hashPassword(newPassword(fd));
  const id = await db.transaction(async (tx) => {
    const [mark] = await tx.insert(settings).values({ key: setupKey(raw), value: new Date().toISOString() }).onConflictDoNothing().returning();
    if (!mark) throw new Oops('Mã này vừa được dùng.');
    if (has) { await tx.update(users).set({ role: 'admin' }).where(eq(users.id, has.id)); return has.id; }
    const [u] = await tx.insert(users).values({ name, ...c, passwordHash, role: 'admin' }).returning({ id: users.id });
    return u.id;
  });
  await startSession(id);
  redirect('/quan-tri');
});
