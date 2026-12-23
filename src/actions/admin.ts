'use server';
import { and, count, eq, gt } from 'drizzle-orm';
import { db, nfcTags, passwordResets, reports, sessions, subscriptions, users, villages, workshops } from '@/db';
import { act } from '@/lib/act';
import { actAdmin } from '@/lib/auth';
import { seedDemo, seedVillages, wipeDemo } from '@/lib/demo';
import { isCraft, PLANS, PROVINCES } from '@/lib/format';
import { simulateTap } from '@/lib/nfc';
import { notify, staffOf } from '@/lib/notify';
import { BANK_KEYS, setSetting } from '@/lib/settings';
import { cleanUid } from '@/lib/tag';
import { nfcMaster } from '@/lib/tap';
import { mustId, Oops, sha, slugify, str, token, uid } from '@/lib/util';
import { BANKS } from '@/lib/vietqr';
import { randomBytes } from 'node:crypto';

export const reviewWorkshop = act(async (fd) => {
  await actAdmin();
  const to = String(fd.get('to'));
  if (to !== 'approved' && to !== 'rejected' && to !== 'suspended') throw new Oops('Thao tác không hợp lệ.');
  const note = str(fd, 'note', 'lý do', { max: 500, required: to !== 'approved' });
  const [w] = await db.update(workshops).set({ status: to, reviewNote: note || null }).where(eq(workshops.id, mustId(fd))).returning();
  const title = { approved: `${w.name} đã được duyệt`, rejected: `Hồ sơ ${w.name} cần sửa`, suspended: `${w.name} bị tạm khóa` }[to];
  await notify(await staffOf(w.id), { title, body: note || 'Bạn có thể cấp hộ chiếu và bán hàng từ bây giờ.', href: `/xuong/${w.slug}` });
  return { ok: 'Đã lưu và báo cho cơ sở.' };
});
export const decidePlan = act(async (fd) => {
  await actAdmin();
  const id = mustId(fd);
  await db.transaction(async (tx) => {
    const [s] = await tx.select().from(subscriptions).where(and(eq(subscriptions.id, id), eq(subscriptions.status, 'pending'))).for('update');
    if (!s) throw new Oops('Đăng ký này đã được xử lý.');
    const ok = fd.get('to') === 'active';
    // Gói cũ dừng ngay khi gói mới bắt đầu, để hạn mức không bị tính chồng.
    const startsAt = new Date(), endsAt = new Date(startsAt); endsAt.setFullYear(endsAt.getFullYear() + 1);
    if (ok) await tx.update(subscriptions).set({ endsAt: startsAt }).where(and(eq(subscriptions.workshopId, s.workshopId), eq(subscriptions.status, 'active'), gt(subscriptions.endsAt, startsAt)));
    await tx.update(subscriptions).set(ok ? { status: 'active', startsAt, endsAt } : { status: 'rejected' }).where(eq(subscriptions.id, id));
    const [w] = await tx.select().from(workshops).where(eq(workshops.id, s.workshopId));
    await notify([w.ownerId], { title: ok ? `Gói ${PLANS[s.plan].name} đã bật` : `Chưa nhận được tiền gói ${PLANS[s.plan].name}`, body: ok ? 'Dùng được trong 12 tháng.' : 'Kiểm tra lại giao dịch hoặc liên hệ CHẠM.', href: `/xuong/${w.slug}/goi` }, tx);
  });
  return { ok: 'Đã xử lý.' };
});
export const setUser = act(async (fd) => {
  const me = await actAdmin();
  const id = mustId(fd), to = String(fd.get('to'));
  if (id === me.id) throw new Oops('Bạn không tự đổi quyền của mình được.');
  if (to === 'lock') { await db.update(users).set({ locked: true }).where(eq(users.id, id)); await db.delete(sessions).where(eq(sessions.userId, id)); }
  else if (to === 'unlock') await db.update(users).set({ locked: false }).where(eq(users.id, id));
  else if (to === 'admin' || to === 'user') await db.update(users).set({ role: to }).where(eq(users.id, id));
  else throw new Oops('Thao tác không hợp lệ.');
  return { ok: 'Đã lưu.' };
});
export const resetLink = act(async (fd) => {
  await actAdmin();
  const t = token();
  await db.insert(passwordResets).values({ id: sha(t), userId: mustId(fd), expiresAt: new Date(Date.now() + 864e5) });
  return { data: { path: `/dat-lai-mat-khau/${t}` } };
});
export const closeReport = act(async (fd) => {
  await actAdmin();
  const [r] = await db.update(reports).set({ status: 'closed', resolution: str(fd, 'resolution', 'kết quả xử lý', { required: true, max: 500 }) }).where(eq(reports.id, mustId(fd))).returning();
  if (r?.reporterId) await notify([r.reporterId], { title: 'Báo cáo của bạn đã được xử lý', body: r.resolution!, href: r.code ? `/p/${r.code}` : undefined });
  return { ok: 'Đã đóng báo cáo.' };
});
export const saveVillage = act(async (fd) => {
  await actAdmin();
  const craft = String(fd.get('craft')), province = String(fd.get('province'));
  if (!isCraft(craft) || !PROVINCES.includes(province)) throw new Oops('Chọn nghề và tỉnh thành.');
  const v = { name: str(fd, 'name', 'tên làng', { required: true, max: 80 }), craft, province, about: str(fd, 'about', 'giới thiệu', { max: 1500 }) };
  const id = uid(fd, 'id');
  if (id) { await db.update(villages).set(v).where(eq(villages.id, id)); return { ok: 'Đã lưu.' }; }
  const slug = slugify(v.name);
  const [has] = await db.select({ n: count() }).from(villages).where(eq(villages.slug, slug));
  await db.insert(villages).values({ ...v, slug: has.n ? `${slug}-${slugify(province)}` : slug });
  return { ok: 'Đã thêm làng nghề.' };
});
export const deleteVillage = act(async (fd) => { await actAdmin(); await db.delete(villages).where(eq(villages.id, mustId(fd))); return { ok: 'Đã xóa.' }; });

export const addTags = act(async (fd) => {
  await actAdmin();
  const workshopId = mustId(fd, 'workshop');
  const list = [...new Set(str(fd, 'uids', 'số chip', { required: true, max: 20000 }).split(/[\n,;]+/).map(cleanUid).filter(Boolean))];
  const bad = list.find((u) => u.length !== 14 || !u.startsWith('04'));
  if (bad) throw new Oops(`Số chip ${bad.slice(0, 20)} chưa đúng. Chip NXP có 14 ký tự, bắt đầu bằng 04.`);
  const r = await db.insert(nfcTags).values(list.map((u) => ({ uid: u, workshopId }))).onConflictDoNothing().returning({ id: nfcTags.id });
  return { ok: `Đã thêm ${r.length} chip${r.length < list.length ? `, bỏ qua ${list.length - r.length} chip đã có` : ''}.` };
});
export const addTestTag = act(async (fd) => {
  await actAdmin();
  const u = 'FF' + randomBytes(6).toString('hex').toUpperCase(); // chip thật luôn bắt đầu bằng 04
  await db.insert(nfcTags).values({ uid: u, workshopId: mustId(fd, 'workshop'), virtual: true });
  return { ok: `Đã tạo tem thử ${u}.` };
});
export const setTag = act(async (fd) => { await actAdmin(); await db.update(nfcTags).set({ disabled: fd.get('to') === 'off' }).where(eq(nfcTags.id, mustId(fd))); return { ok: 'Đã lưu.' }; });
export const tapTest = act(async (fd) => {
  await actAdmin();
  const [t] = await db.select().from(nfcTags).where(eq(nfcTags.id, mustId(fd)));
  if (!t?.virtual) throw new Oops('Chỉ tem thử mới chạm giả lập được. Chip thật phải chạm bằng điện thoại.');
  const { e, m } = simulateTap(await nfcMaster(), t.uid, t.counter + 1);
  return { data: { path: `/t?e=${e}&m=${m}` } };
});
export const saveSettings = act(async (fd) => {
  await actAdmin();
  const bin = String(fd.get('bank_bin') ?? '');
  if (bin && !BANKS[bin]) throw new Oops('Chọn ngân hàng trong danh sách.');
  const acc = str(fd, 'bank_account', 'số tài khoản').replace(/\s/g, '');
  if (bin && !/^[0-9A-Za-z]{6,19}$/.test(acc)) throw new Oops('Số tài khoản chưa đúng.');
  for (const k of BANK_KEYS) await setSetting(k, k === 'bank_account' ? acc : k === 'bank_holder' ? str(fd, k, 'chủ tài khoản', { max: 60 }).toUpperCase() : str(fd, k, k, { max: 100 }));
  return { ok: 'Đã lưu.' };
});
export const demo = act(async (fd) => {
  const u = await actAdmin();
  const to = String(fd.get('to'));
  if (to === 'villages') return { ok: `Đã thêm ${await seedVillages()} làng nghề.` };
  if (to === 'wipe') { await wipeDemo(); return { ok: 'Đã xóa dữ liệu mẫu.' }; }
  const pw = await seedDemo(u.id);
  return { ok: 'Đã tạo dữ liệu mẫu.', data: { password: pw } };
});
