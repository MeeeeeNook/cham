'use server';
import { and, count, eq, gt } from 'drizzle-orm';
import { db, follows, nfcTags, nfcWriters, subscriptions, villageManagers, passwordResets, products, reports, sessions, users, villages, workshops } from '@/db';
import { act } from '@/lib/act';
import { L } from '@/lib/fmt';
import { actAdmin } from '@/lib/auth';
import { log } from '@/lib/audit';
import { redirect } from 'next/navigation';
import { askJson } from '@/lib/ai';
import { sendMail } from '@/lib/mail';
import { seedDemo, seedVillages, wipeDemo } from '@/lib/demo';
import { isCraft, isPlan, PLANS, PROVINCES } from '@/lib/format';
import { simulateTap } from '@/lib/nfc';
import { notify, staffOf } from '@/lib/notify';
import { BANK_KEYS, setSetting } from '@/lib/settings';
import { settlePlan } from '@/lib/plans';
import { cleanUid } from '@/lib/tag';
import { newPairCode } from '@/lib/writer';
import { nfcMaster } from '@/lib/tap';
import { mustId, Oops, sha, slugify, str, token, uid } from '@/lib/util';
import { BANKS } from '@/lib/vietqr';
import { randomBytes } from 'node:crypto';
import { normEmail, normPhone } from '@/lib/util';

export const reviewWorkshop = act(async (fd) => {
  const me = await actAdmin(), id = mustId(fd), to = String(fd.get('to'));
  const [old] = await db.select().from(workshops).where(eq(workshops.id, id));
  if (!old) throw new Oops('Không tìm thấy xưởng này.');
  const href = `/quan-tri/co-so/${id}`;
  // Phần chữ xưởng đã duyệt vừa sửa: đồng ý thì đưa lên trang, không thì bỏ và báo lý do.
  if (to === 'sua-ok' || to === 'sua-khong') {
    if (!old.pending) throw new Oops('Không còn phần nào chờ duyệt.');
    const note = str(fd, 'note', 'lý do', { max: 500, required: to === 'sua-khong' });
    await db.update(workshops).set({ ...(to === 'sua-ok' ? old.pending as Partial<typeof workshops.$inferInsert> : {}), pending: null }).where(eq(workshops.id, id));
    await notify(await staffOf(id), { title: to === 'sua-ok' ? L(`Nội dung mới của ${old.name} đã lên trang`, `The new text for ${old.name} is live`) : L(`Phần vừa sửa của ${old.name} chưa đăng được`, `The changes to ${old.name} were not published`), body: note, href: `/xuong/${old.slug}/ho-so` });
    await log(me.id, to === 'sua-ok' ? 'Duyệt phần sửa của xưởng' : 'Từ chối phần sửa của xưởng', old.name, { href, detail: note });
    return { ok: 'Đã lưu và báo cho xưởng.' };
  }
  if (to !== 'approved' && to !== 'rejected' && to !== 'suspended') throw new Oops('Thao tác không hợp lệ.');
  const note = str(fd, 'note', 'lý do', { max: 500, required: to !== 'approved' }), back = to === 'approved' && old.status === 'suspended';
  const [w] = await db.update(workshops).set({ status: to, reviewNote: note || null }).where(eq(workshops.id, id)).returning();
  const title = back ? L(`${w.name} đã được mở lại`, `${w.name} is active again`) : { approved: L(`${w.name} đã được duyệt`, `${w.name} is approved`), rejected: L(`Hồ sơ ${w.name} cần sửa`, `${w.name} needs changes`), suspended: L(`${w.name} bị tạm khóa`, `${w.name} is suspended`) }[to];
  await notify(await staffOf(w.id), { title, body: note || L('Bạn có thể cấp hộ chiếu và in tem từ bây giờ.', 'You can issue passports and print tags now.'), href: `/xuong/${w.slug}` });
  await log(me.id, back ? 'Mở khóa xưởng' : { approved: 'Duyệt xưởng', rejected: 'Yêu cầu xưởng sửa', suspended: 'Khóa xưởng' }[to], w.name, { href, detail: note });
  return { ok: 'Đã lưu và báo cho xưởng.' };
});
export const decidePlan = act(async (fd) => {
  const me = await actAdmin();
  const id = mustId(fd), on = fd.get('to') === 'active';
  await db.transaction((tx) => settlePlan(tx, id, on));
  await log(me.id, on ? 'Bật gói sau khi nhận tiền' : 'Hủy đăng ký gói', String(fd.get('name') ?? ''), { href: '/quan-tri/goi' });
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
  const [u] = await db.select({ name: users.name }).from(users).where(eq(users.id, id));
  await log(me.id, { lock: 'Khóa tài khoản', unlock: 'Mở khóa tài khoản', admin: 'Cho làm quản trị', user: 'Bỏ quyền quản trị' }[to]!, u?.name ?? '', { href: `/quan-tri/nguoi-dung?q=${encodeURIComponent(u?.name ?? '')}`, detail: str(fd, 'note', 'lý do', { max: 300 }) });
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
  if (r?.reporterId) await notify([r.reporterId], { title: L('Báo cáo của bạn đã được xử lý', 'Your report has been handled'), body: r.resolution!, href: '/tin-nhan' });
  return { ok: 'Đã đóng báo cáo.' };
});
export const saveVillage = act(async (fd) => {
  await actAdmin();
  const craft = String(fd.get('craft')), province = String(fd.get('province'));
  if (!isCraft(craft) || !PROVINCES.includes(province)) throw new Oops('Chọn nghề và tỉnh thành.');
  const v = { name: str(fd, 'name', 'tên làng', { required: true, max: 80 }), craft, province, about: str(fd, 'about', 'giới thiệu', { max: 1500 }), aboutEn: str(fd, 'aboutEn', 'giới thiệu tiếng Anh', { max: 1500 }) };
  const id = uid(fd, 'id');
  if (id) { await db.update(villages).set(v).where(eq(villages.id, id)); return { ok: 'Đã lưu.' }; }
  const slug = slugify(v.name);
  const [has] = await db.select({ n: count() }).from(villages).where(eq(villages.slug, slug));
  await db.insert(villages).values({ ...v, slug: has.n ? `${slug}-${slugify(province)}` : slug });
  redirect('/quan-tri/lang-nghe');
});
export const deleteVillage = act(async (fd) => { await actAdmin(); await db.delete(villages).where(eq(villages.id, mustId(fd))); redirect('/quan-tri/lang-nghe'); });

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
  return { ok: `Đã tạo tem ảo ${u}.` };
});
export const setTag = act(async (fd) => { await actAdmin(); await db.update(nfcTags).set({ disabled: fd.get('to') === 'off' }).where(eq(nfcTags.id, mustId(fd))); return { ok: 'Đã lưu.' }; });
export const pairWriter = act(async () => { const me = await actAdmin(); const code = await newPairCode(me.id); await log(me.id, 'Tạo mã ghép máy ghi chip', 'Chip NFC', { href: '/quan-tri/nfc' }); return { data: { code } }; });
export const dropWriter = act(async (fd) => { await actAdmin(); await db.delete(nfcWriters).where(eq(nfcWriters.id, mustId(fd))); return { ok: 'Đã ngắt. Máy đó không ghi chip được nữa.' }; });
export const tapTest = act(async (fd) => {
  await actAdmin();
  const [t] = await db.select().from(nfcTags).where(eq(nfcTags.id, mustId(fd)));
  if (!t?.virtual) throw new Oops('Chỉ tem ảo mới chạm giả lập được. Chip thật phải chạm bằng điện thoại.');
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
  const me = await actAdmin();
  const to = String(fd.get('to'));
  if (to === 'villages') return { ok: `Đã có ${await seedVillages()} làng nghề trong danh sách.` };
  if (to === 'wipe') { await wipeDemo(); await log(me.id, 'Xóa dữ liệu minh họa', ''); return { ok: 'Đã xóa dữ liệu minh họa.' }; }
  const pw = await seedDemo();
  return { ok: 'Đã tạo dữ liệu minh họa.', data: { password: pw } };
});

/* ---------- Duyệt sản phẩm ---------- */
/** Sửa tên song ngữ mà không thay đổi hồ sơ, đường dẫn hay quyết định duyệt. */
export const renameProduct = act(async (fd) => {
  const me = await actAdmin(), id = mustId(fd);
  const name = str(fd, 'name', 'tên sản phẩm', { required: true, max: 120 });
  const nameEn = str(fd, 'nameEn', 'tên sản phẩm tiếng Anh', { max: 156 });
  await db.transaction(async (tx) => {
    const [p] = await tx.select().from(products).where(eq(products.id, id)).for('update');
    if (!p) throw new Oops('Không tìm thấy sản phẩm.');
    if (String(fd.get('seen')) !== p.updatedAt.toISOString() || String(fd.get('statusSeen')) !== p.status)
      throw new Oops(L('Sản phẩm vừa được sửa hoặc đổi trạng thái. Tải lại trước khi lưu.', 'The product changed. Reload before saving.'));
    if (p.nameEn && !nameEn) throw new Oops(L('Giữ tên tiếng Anh của sản phẩm.', 'Keep the English product name.'));
    if (name === p.name && nameEn === p.nameEn) return;
    await tx.update(products).set({ name, nameEn, updatedAt: new Date() }).where(eq(products.id, id));
    await log(me.id, 'Sửa tên sản phẩm', name, { href: `/quan-tri/san-pham/${id}`, detail: `Tên trước: ${p.name} | ${p.nameEn}; giữ trạng thái ${p.status}` }, tx);
  });
  redirect(`/quan-tri/san-pham/${id}?luu=1`);
});
export const reviewProduct = act(async (fd) => {
  const me = await actAdmin();
  const id = mustId(fd), go = String(fd.get('go'));
  const p = await db.query.products.findFirst({ where: eq(products.id, id), with: { workshop: true } });
  if (!p) throw new Oops('Không tìm thấy sản phẩm.');
  const href = `/xuong/${p.workshop.slug}/san-pham/${id}`;
  if (go === 'back') {
    if (p.status !== 'pending') throw new Oops('Sản phẩm này không còn chờ duyệt.');
    const reviewNote = str(fd, 'note', 'điều cần sửa', { required: true, max: 500 });
    await db.update(products).set({ status: 'rejected', reviewNote }).where(eq(products.id, id));
    await notify(await staffOf(p.workshopId), { title: L(`${p.name} cần sửa`, `${p.nameEn || p.name} needs changes`), body: reviewNote, href });
    await log(me.id, 'Trả lại sản phẩm', p.name, { href: `/quan-tri/san-pham/${id}`, detail: reviewNote });
    return { ok: 'Đã trả lại và báo cho xưởng.' };
  }
  if (go === 'down') {
    if (p.status !== 'active' && p.status !== 'archived') throw new Oops('Sản phẩm này chưa đăng.');
    const reviewNote = str(fd, 'note', 'lý do', { required: true, max: 500 });
    await db.update(products).set({ status: 'rejected', reviewNote }).where(eq(products.id, id));
    await notify(await staffOf(p.workshopId), { title: L(`${p.name} đã bị gỡ khỏi trang`, `${p.nameEn || p.name} was taken down`), body: reviewNote, href });
    await log(me.id, 'Gỡ sản phẩm', p.name, { href: `/quan-tri/san-pham/${id}`, detail: reviewNote });
    return { ok: 'Đã gỡ và báo cho xưởng.' };
  }
  if (go !== 'publish') throw new Oops('Thao tác không hợp lệ.');
  // Xưởng sửa trong lúc bạn đang đọc thì phải xem lại bản mới.
  if (String(fd.get('seen')) !== p.updatedAt.toISOString()) throw new Oops('Xưởng vừa sửa sản phẩm này. Tải lại trang để xem bản mới.');
  if (p.workshop.status !== 'approved') throw new Oops('Xưởng này chưa được duyệt. Duyệt xưởng trước.');
  await db.update(products).set({ status: 'active', reviewNote: null, publishedAt: p.publishedAt ?? new Date() }).where(eq(products.id, id));
  const fans = (await db.select({ id: follows.userId }).from(follows).where(eq(follows.workshopId, p.workshopId))).map((x) => x.id);
  await notify(await staffOf(p.workshopId), { title: L(`${p.name} đã được đăng`, `${p.nameEn || p.name} is live`), body: L('Bạn có thể cấp hộ chiếu cho sản phẩm này.', 'You can now issue passports for it.'), href });
  await notify(fans, { title: L(`${p.workshop.name} vừa đăng món mới`, `${p.workshop.name} has a new piece`), body: L(p.name, p.nameEn || p.name), href: `/san-pham/${p.slug ?? id}` });
  await log(me.id, 'Duyệt sản phẩm', p.name, { href: `/quan-tri/san-pham/${id}` });
  return { ok: 'Đã đăng và báo cho xưởng.' };
});
export const testAi = act(async () => {
  await actAdmin();
  const r = await askJson<{ en: string }>('Dịch sang tiếng Anh, trả về en.', [{ type: 'text', text: 'Bình gốm vẽ sen' }], { type: 'object', additionalProperties: false, required: ['en'], properties: { en: { type: 'string' } } });
  return { ok: `AI trả lời: ${String(r.en).slice(0, 80)}` };
});
export const testMail = act(async () => {
  const u = await actAdmin();
  if (!u.email) throw new Oops('Tài khoản của bạn chưa có email. Thêm ở mục Tôi rồi thử lại.');
  if (!(await sendMail(u.email, 'CHẠM gửi thử', 'Email của CHẠM đã hoạt động.'))) throw new Oops('Chưa gửi được. Kiểm tra RESEND_API_KEY, EMAIL_FROM và tên miền gửi.');
  return { ok: `Đã gửi tới ${u.email}.` };
});
/** Quản trị đặt gói cho một xưởng: chọn gói, số tháng, hoặc kết thúc gói đang chạy. */
export const giftPlan = act(async (fd) => {
  const me = await actAdmin();
  const id = mustId(fd), plan = String(fd.get('plan')), end = fd.get('to') === 'end', months = end ? 0 : Math.min(36, Math.max(1, Math.round(Number(fd.get('months') ?? 3)) || 3));
  if (!end && !isPlan(plan)) throw new Oops('Chọn một gói.');
  await db.transaction(async (tx) => {
    const [w] = await tx.select().from(workshops).where(eq(workshops.id, id)).for('update');
    if (!w || w.status !== 'approved') throw new Oops('Duyệt xưởng trước đã.');
    const now = new Date(), endsAt = new Date(now); endsAt.setMonth(endsAt.getMonth() + months);
    await tx.update(subscriptions).set({ endsAt: now }).where(and(eq(subscriptions.workshopId, id), eq(subscriptions.status, 'active'), gt(subscriptions.endsAt, now)));
    if (!end && isPlan(plan)) await tx.insert(subscriptions).values({ workshopId: id, plan, amount: 0, gift: true, ref: 'TANG' + randomBytes(4).toString('hex').toUpperCase(), status: 'active', startsAt: now, endsAt });
    const name = isPlan(plan) ? PLANS[plan].name : '';
    await notify([w.ownerId], { title: end ? L('Gói của xưởng đã kết thúc', 'Your plan has ended') : L(`Xưởng được dùng gói ${name} trong ${months} tháng`, `Your workshop has the ${name} plan for ${months} months`), body: end ? L('Hộ chiếu đã cấp vẫn mở được như cũ.', 'Passports already issued stay open.') : L('Dùng được ngay.', 'It starts now.'), href: `/xuong/${w.slug}/goi` }, tx);
    await log(me.id, end ? 'Kết thúc gói' : `Tặng gói ${name}, ${months} tháng`, w.name, { href: `/quan-tri/co-so/${id}` }, tx);
  });
  return { ok: end ? 'Đã kết thúc gói.' : `Đã đặt gói trong ${months} tháng.` };
});
export const setManager = act(async (fd) => {
  await actAdmin();
  const villageId = mustId(fd), off = uid(fd, 'user');
  if (off) { await db.delete(villageManagers).where(and(eq(villageManagers.villageId, villageId), eq(villageManagers.userId, off))); return { ok: 'Đã gỡ quyền.' }; }
  const raw = str(fd, 'contact', 'số điện thoại hoặc email', { required: true });
  const phone = normPhone(raw), email = normEmail(raw);
  const [u] = phone || email ? await db.select().from(users).where(phone ? eq(users.phone, phone) : eq(users.email, email!)) : [];
  if (!u) throw new Oops('Chưa có tài khoản này. Nhờ họ đăng ký trước.');
  await db.insert(villageManagers).values({ villageId, userId: u.id }).onConflictDoNothing();
  await notify([u.id], { title: L('Bạn xem được số liệu của làng nghề', 'You can now see the village figures'), href: '/lang' });
  return { ok: `${u.name} đã xem được số liệu của làng.` };
});
