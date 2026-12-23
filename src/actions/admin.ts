'use server';
import { and, count, eq, gt } from 'drizzle-orm';
import { artisans, db, nfcTags, subscriptions, villageManagers, passwordResets, products, reports, sessions, users, villages, workshops } from '@/db';
import { act } from '@/lib/act';
import { actAdmin } from '@/lib/auth';
import { askJson } from '@/lib/ai';
import { sendMail } from '@/lib/mail';
import { seedDemo, seedVillages, wipeDemo } from '@/lib/demo';
import { isCraft, isPlan, PLANS, PROVINCES } from '@/lib/format';
import { simulateTap } from '@/lib/nfc';
import { notify, staffOf } from '@/lib/notify';
import { BANK_KEYS, setSetting } from '@/lib/settings';
import { settlePlan } from '@/lib/plans';
import { cleanUid } from '@/lib/tag';
import { nfcMaster } from '@/lib/tap';
import { mustId, Oops, sha, slugify, str, token, uid } from '@/lib/util';
import { BANKS } from '@/lib/vietqr';
import { randomBytes } from 'node:crypto';
import { normEmail, normPhone } from '@/lib/util';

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
  await db.transaction((tx) => settlePlan(tx, id, fd.get('to') === 'active'));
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
  const v = { name: str(fd, 'name', 'tên làng', { required: true, max: 80 }), craft, province, about: str(fd, 'about', 'giới thiệu', { max: 1500 }), aboutEn: str(fd, 'aboutEn', 'giới thiệu tiếng Anh', { max: 1500 }) };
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
  await actAdmin();
  const to = String(fd.get('to'));
  if (to === 'villages') return { ok: `Đã có ${await seedVillages()} làng nghề trong danh sách.` };
  if (to === 'wipe') { await wipeDemo(); return { ok: 'Đã xóa dữ liệu mẫu.' }; }
  const pw = await seedDemo();
  return { ok: 'Đã tạo dữ liệu mẫu.', data: { password: pw } };
});

/* ---------- Duyệt sản phẩm ---------- */
export const reviewProduct = act(async (fd) => {
  await actAdmin();
  const id = mustId(fd), go = String(fd.get('go'));
  const p = await db.query.products.findFirst({ where: eq(products.id, id), with: { workshop: true } });
  if (!p) throw new Oops('Không tìm thấy sản phẩm.');
  const href = `/xuong/${p.workshop.slug}/san-pham/${id}`;
  if (go === 'back') {
    if (p.status !== 'pending') throw new Oops('Sản phẩm này không còn chờ duyệt.');
    const reviewNote = str(fd, 'note', 'điều cần sửa', { required: true, max: 500 });
    await db.update(products).set({ status: 'rejected', reviewNote }).where(eq(products.id, id));
    await notify(await staffOf(p.workshopId), { title: `${p.name} cần sửa`, body: reviewNote, href });
    return { ok: 'Đã trả lại và báo cho cơ sở.' };
  }
  const f = (k: string, max: number) => str(fd, k, 'bản tiếng Anh', { max });
  const titles = fd.getAll('stepEn_title').map((x) => String(x).trim().slice(0, 100)), details = fd.getAll('stepEn_detail').map((x) => String(x).trim().slice(0, 700));
  const en = { nameEn: f('nameEn', 120), summaryEn: f('summaryEn', 400), storyEn: f('storyEn', 6000), materialsEn: f('materialsEn', 400), techniqueEn: f('techniqueEn', 400), dimensionsEn: f('dimensionsEn', 150), careEn: f('careEn', 900), patternEn: f('patternEn', 400), sourceEn: f('sourceEn', 400), stepsEn: p.steps.map((_, i) => ({ title: titles[i] ?? '', detail: details[i] ?? '' })) };
  if (go === 'publish') {
    // Cơ sở sửa trong lúc bạn đang đọc thì phải xem lại bản mới.
    if (String(fd.get('seen')) !== p.updatedAt.toISOString()) throw new Oops('Cơ sở vừa sửa sản phẩm này. Tải lại trang để xem bản mới.');
    const need: [string, string, string][] = [['tên', p.name, en.nameEn], ['mô tả ngắn', p.summary, en.summaryEn], ['câu chuyện', p.story, en.storyEn], ['chất liệu', p.materials, en.materialsEn], ['kỹ thuật', p.technique, en.techniqueEn], ['cách bảo quản', p.care, en.careEn], ['hoa văn', p.pattern, en.patternEn], ['nguồn nguyên liệu', p.source, en.sourceEn], ...p.steps.map((s, i): [string, string, string] => [`bước ${i + 1}`, s.title, en.stepsEn[i].title])];
    const miss = need.filter(([, vi, e]) => vi && !e).map(([k]) => k);
    if (miss.length) throw new Oops(`Còn thiếu bản tiếng Anh: ${miss.join(', ')}.`);
    if (p.workshop.status !== 'approved') throw new Oops('Cơ sở này chưa được duyệt. Duyệt cơ sở trước.');
    await db.update(products).set({ ...en, status: 'active', reviewNote: null }).where(eq(products.id, id));
    await notify(await staffOf(p.workshopId), { title: `${p.name} đã được đăng`, body: 'Bạn có thể cấp hộ chiếu cho sản phẩm này.', href });
    return { ok: 'Đã đăng và báo cho cơ sở.' };
  }
  await db.update(products).set(en).where(eq(products.id, id));
  return { ok: 'Đã lưu bản tiếng Anh.' };
});
export const saveWorkshopEn = act(async (fd) => {
  await actAdmin();
  const id = mustId(fd);
  await db.update(workshops).set({ aboutEn: str(fd, 'aboutEn', 'giới thiệu tiếng Anh', { max: 3000 }) }).where(eq(workshops.id, id));
  for (const a of await db.select({ id: artisans.id }).from(artisans).where(eq(artisans.workshopId, id)))
    if (fd.has(`t_${a.id}`)) await db.update(artisans).set({ titleEn: str(fd, `t_${a.id}`, 'danh hiệu tiếng Anh', { max: 120 }), bioEn: str(fd, `b_${a.id}`, 'tiểu sử tiếng Anh', { max: 3000 }) }).where(eq(artisans.id, a.id));
  return { ok: 'Đã lưu bản tiếng Anh.' };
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
/** Đề án hứa miễn phí 3 tháng cho cơ sở ở làng thí điểm. */
export const giftPlan = act(async (fd) => {
  await actAdmin();
  const id = mustId(fd), plan = String(fd.get('plan'));
  if (!isPlan(plan)) throw new Oops('Chọn một gói.');
  await db.transaction(async (tx) => {
    const [w] = await tx.select().from(workshops).where(eq(workshops.id, id)).for('update');
    if (!w || w.status !== 'approved') throw new Oops('Duyệt cơ sở trước đã.');
    const now = new Date(), endsAt = new Date(now); endsAt.setMonth(endsAt.getMonth() + 3);
    if ((await tx.select({ id: subscriptions.id }).from(subscriptions).where(and(eq(subscriptions.workshopId, id), eq(subscriptions.status, 'active'), gt(subscriptions.endsAt, now)))).length) throw new Oops('Cơ sở đang có gói còn hạn.');
    await tx.insert(subscriptions).values({ workshopId: id, plan, amount: 0, gift: true, ref: 'TANG' + randomBytes(4).toString('hex').toUpperCase(), status: 'active', startsAt: now, endsAt });
    await notify([w.ownerId], { title: `CHẠM tặng gói ${PLANS[plan].name} trong 3 tháng`, body: 'Dùng được ngay.', href: `/xuong/${w.slug}/goi` }, tx);
  });
  return { ok: 'Đã tặng gói 3 tháng.' };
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
  await notify([u.id], { title: 'Bạn xem được số liệu của làng nghề', href: '/lang' });
  return { ok: `${u.name} đã xem được số liệu của làng.` };
});
