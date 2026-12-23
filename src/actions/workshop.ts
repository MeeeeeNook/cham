'use server';
import { and, count, eq, gt, inArray, isNull, ne, sql } from 'drizzle-orm';
import { redirect } from 'next/navigation';
import { artisans, db, images, invites, members, orders, passports, productImages, products, reports, subscriptions, villages, workshops } from '@/db';
import { act } from '@/lib/act';
import { actUser, actWorkshop } from '@/lib/auth';
import { isCraft, isPlan, PLANS, PROVINCES, today } from '@/lib/format';
import { guard } from '@/lib/limit';
import { admins, notify } from '@/lib/notify';
import { addEvent, issueBatch, planOf } from '@/lib/passport';
import { attachTag, cleanUid } from '@/lib/tag';
import { L } from '@/lib/fmt';
import { isRealAdmin } from '@/lib/admin-role';
import { WORKSHOP_REVIEWED } from '@/lib/review-snapshot';
import { code, int, isId, mustId, Oops, sha, slugify, str, token, uid, year } from '@/lib/util';
import { canLeaveDemoPhoneBlank, readWorkshopPhone } from '@/lib/workshop-phone';

/* ---------- Hồ sơ xưởng ---------- */
async function profile(fd: FormData, allowBlankPhone = false) {
  const craft = String(fd.get('craft') ?? ''), province = String(fd.get('province') ?? '');
  if (!isCraft(craft)) throw new Oops('Chọn nghề của xưởng.');
  if (!PROVINCES.includes(province)) throw new Oops('Chọn tỉnh thành.');
  const phone = readWorkshopPhone(fd, allowBlankPhone);
  const villageId = uid(fd, 'village');
  if (villageId) { const [v] = await db.select({ id: villages.id }).from(villages).where(eq(villages.id, villageId)); if (!v) throw new Oops('Làng nghề không còn trong danh sách.'); }
  return {
    name: str(fd, 'name', 'tên xưởng', { required: true, min: 3, max: 80 }), craft, province, phone, villageId,
    address: str(fd, 'address', 'địa chỉ', { required: true, min: 5, max: 200 }),
    about: str(fd, 'about', 'giới thiệu', { max: 4000 }), founded: year(fd, 'founded', 'năm mở xưởng'),
    coverId: uid(fd, 'cover'),
  };
}
const link = (fd: FormData, k: string) => { const v = str(fd, k, 'đường dẫn', { max: 200 }); if (!v) return ''; const x = /^https?:\/\//i.test(v) ? v : `https://${v}`; try { if (!new URL(x).hostname.includes('.')) throw 0; return x; } catch { throw new Oops(L('Đường dẫn website hoặc Facebook chưa đúng.', 'The website or Facebook link does not look right.')); } };
/** Trang của xưởng, đủ hai thứ tiếng. */
async function page(fd: FormData) {
  const v = (k: string, label: string, max: number) => ({ [k]: str(fd, k, label, { max }), [`${k}En`]: str(fd, `${k}En`, `${label} tiếng Anh`, { max: Math.round(max * 1.3) }) }) as Record<string, string>;
  const t = { ...v('tagline', 'câu giới thiệu', 140), ...v('about', 'giới thiệu', 4000), ...v('heritage', 'nghề có từ khi nào', 160), ...v('hours', 'giờ mở cửa', 120), ...v('visitNote', 'phần ghé thăm', 900) };
  const y = fd.getAll('mile_year').map(String), a = fd.getAll('mile_vi').map(String), b = fd.getAll('mile_en').map(String);
  const timeline = y.map((x, i) => ({ year: x.trim().slice(0, 30), vi: (a[i] ?? '').trim().slice(0, 200), en: (b[i] ?? '').trim().slice(0, 260) })).filter((m) => m.vi).slice(0, 12);
  const names: [string, string][] = [['tagline', 'Một câu về xưởng'], ['about', 'Giới thiệu'], ['heritage', 'Nghề có từ khi nào'], ['hours', 'Giờ mở cửa'], ['visitNote', 'Khách đến được xem gì']];
  const miss = [...names.filter(([k]) => t[k] && !t[`${k}En`]).map(([, n]) => n), ...(timeline.some((m) => !m.en) ? ['Các mốc đáng nhớ'] : [])];
  const pics = [...new Set(fd.getAll('gallery').map(String).filter(isId))].slice(0, 12), ok = pics.length ? new Set((await db.select({ id: images.id }).from(images).where(inArray(images.id, pics))).map((x) => x.id)) : new Set<string>();
  return { set: { ...t, timeline, gallery: pics.filter((x) => ok.has(x)), visits: fd.get('visits') === '1', website: link(fd, 'website'), facebook: link(fd, 'facebook') }, miss };
}
export const createWorkshop = act(async (fd) => {
  const u = await actUser();
  await guard(`ws:${u.id}`, 5, 86400);
  const p = await profile(fd);
  const [{ n }] = await db.select({ n: count() }).from(workshops).where(eq(workshops.ownerId, u.id));
  if (n >= 5) throw new Oops('Mỗi tài khoản mở tối đa 5 xưởng.');
  const base = slugify(p.name);
  const slug = await db.transaction(async (tx) => {
    let s = base;
    const RESERVED = ['mo', 'moi', 'canh-bao', 'don'];
    while (RESERVED.includes(s) || (await tx.select({ id: workshops.id }).from(workshops).where(eq(workshops.slug, s))).length) s = `${base}-${code(4).toLowerCase()}`;
    const [w] = await tx.insert(workshops).values({ ...p, slug: s, ownerId: u.id }).returning();
    await tx.insert(members).values({ workshopId: w.id, userId: u.id, role: 'owner' });
    return s;
  });
  await notify(await admins(), { title: 'Có xưởng mới chờ duyệt', body: p.name, href: '/quan-tri/co-so' });
  redirect(`/xuong/${slug}`);
});

export const saveWorkshop = act(async (fd) => {
  const { workshop: w, user, isOwner } = await actWorkshop(fd, { owner: true });
  const p = await profile(fd, canLeaveDemoPhoneBlank(w, { demo: user.demo, isOwner }));
  const x = fd.get('full') ? await page(fd) : null;
  // Re-read under the same lock used by moderation: a seller who began editing
  // a pending workshop before approval must not overwrite reviewed fields live.
  const {held,again,hadPending} = await db.transaction(async tx=>{
    const [current] = await tx.select().from(workshops).where(eq(workshops.id,w.id)).for('update');
    if (!current || current.ownerId!==w.ownerId || current.status==='suspended') throw new Oops(L('Hồ sơ đã thay đổi. Tải lại trang trước khi lưu.', 'This record changed. Refresh before saving.'));
    const again=current.status==='rejected';
    const next: Record<string, unknown> = { ...p, ...x?.set }, wait: Record<string, unknown> = {};
    if (current.status === 'approved' && !isRealAdmin(user)) for (const k of WORKSHOP_REVIEWED) if (k in next) { if (JSON.stringify(next[k] ?? null) !== JSON.stringify(current[k] ?? null)) wait[k] = next[k]; delete next[k]; }
    const held=Object.keys(wait).length>0;
    await tx.update(workshops).set({...next,pending:held?wait:null,...(again?{status:'pending' as const,reviewNote:null}:{})}).where(eq(workshops.id,w.id));
    return {held,again,hadPending:!!current.pending};
  });
  if (held && !hadPending) await notify(await admins(), { title: 'Xưởng vừa sửa phần giới thiệu', body: w.name, href: `/quan-tri/co-so/${w.id}` });
  if (again) await notify(await admins(), { title: 'Xưởng gửi lại hồ sơ', body: p.name, href: '/quan-tri/co-so' });
  const tail = x?.miss.length ? L(` Còn thiếu tiếng Anh: ${x.miss.join(', ')}.`, ` English is still missing for: ${x.miss.join(', ')}.`).split('\u0001') : ['', ''];
  if (held) return { ok: L(`Đã lưu. Phần chữ mới chờ CHẠM đọc lại rồi lên trang.${tail[0]}`, `Saved. CHẠM will read the new text before it goes live.${tail[1]}`) };
  return { ok: again ? L('Đã gửi lại hồ sơ để duyệt.', 'Your application was sent again.') : L(`Đã lưu trang của xưởng.${tail[0]}`, `Your workshop page is saved.${tail[1]}`) };
});
/* ---------- Nghệ nhân, thành viên ---------- */
export const saveArtisan = act(async (fd) => {
  const { workshop: w } = await actWorkshop(fd);
  const v = { name: str(fd, 'name', 'tên nghệ nhân', { required: true, max: 80 }), title: str(fd, 'title', 'danh hiệu', { max: 80 }), titleEn: str(fd, 'titleEn', 'danh hiệu tiếng Anh', { max: 120 }), bioEn: str(fd, 'bioEn', 'tiểu sử tiếng Anh', { max: 2600 }), birthYear: int(fd, 'birth', 'năm sinh', { min: 1900, max: new Date().getFullYear() - 10 }), bio: str(fd, 'bio', 'tiểu sử', { max: 2000 }), imageId: uid(fd, 'image') };
  if ((v.title && !v.titleEn) || (v.bio && !v.bioEn)) throw new Oops(L('Điền thêm bản tiếng Anh cho việc làm và đôi nét về nghề. Có nút dịch giúp ngay trên nút Lưu.', 'Please add the English for the title and the short biography. There is a translate button above Save.'));
  const id = uid(fd, 'id');
  if (id) await db.update(artisans).set(v).where(and(eq(artisans.id, id), eq(artisans.workshopId, w.id)));
  else await db.insert(artisans).values({ ...v, workshopId: w.id });
  redirect(`/xuong/${w.slug}/nghe-nhan`);
});
export const deleteArtisan = act(async (fd) => {
  const { workshop: w } = await actWorkshop(fd);
  await db.delete(artisans).where(and(eq(artisans.id, mustId(fd)), eq(artisans.workshopId, w.id)));
  redirect(`/xuong/${w.slug}/nghe-nhan`);
});
export const invite = act(async (fd) => {
  const { workshop: w } = await actWorkshop(fd, { owner: true });
  const t = token();
  await db.insert(invites).values({ id: sha(t), workshopId: w.id, expiresAt: new Date(Date.now() + 3 * 864e5) });
  return { data: { path: `/xuong/moi/${t}` } };
});
export const acceptInvite = act(async (fd) => {
  const u = await actUser();
  const slug = await db.transaction(async (tx) => {
    const [i] = await tx.update(invites).set({ usedBy: u.id }).where(and(eq(invites.id, sha(String(fd.get('token') ?? ''))), isNull(invites.usedBy), gt(invites.expiresAt, new Date()))).returning();
    if (!i) throw new Oops('Lời mời đã dùng hoặc hết hạn. Nhờ chủ xưởng gửi lại.');
    await tx.insert(members).values({ workshopId: i.workshopId, userId: u.id, role: 'staff' }).onConflictDoNothing();
    const [w] = await tx.select().from(workshops).where(eq(workshops.id, i.workshopId));
    await notify([w.ownerId], { title: L(`${u.name} đã tham gia ${w.name}`, `${u.name} joined ${w.name}`), href: `/xuong/${w.slug}/thanh-vien` }, tx);
    return w.slug;
  });
  redirect(`/xuong/${slug}`);
});
export const removeMember = act(async (fd) => {
  const { workshop: w, user, isOwner } = await actWorkshop(fd);
  const id = mustId(fd);
  if (id !== user.id && !isOwner) throw new Oops('Chỉ chủ xưởng mới gỡ được thành viên.');
  await db.delete(members).where(and(eq(members.workshopId, w.id), eq(members.userId, id), ne(members.role, 'owner')));
  if (id === user.id) redirect('/tai-khoan');
  return { ok: 'Đã gỡ thành viên.' };
});

/* ---------- Sản phẩm ---------- */
const TEXTS = [['name', 'Tên sản phẩm', 'Name'], ['summary', 'Mô tả ngắn', 'Short description'], ['story', 'Câu chuyện', 'Story'], ['origin', 'Nguồn gốc', 'Origin'], ['pattern', 'Hoa văn', 'Pattern'], ['source', 'Nguyên liệu lấy từ đâu', 'Material source'], ['materials', 'Chất liệu', 'Materials'], ['technique', 'Kỹ thuật', 'Technique'], ['dimensions', 'Kích thước', 'Dimensions'], ['usage', 'Dùng thế nào', 'How to use'], ['care', 'Giữ gìn, sửa chữa', 'Care']] as const;
/** Đường dẫn đọc được: ten-san-pham, trùng thì thêm bốn ký tự. Đặt một lần, đổi tên sau vẫn giữ. */
async function productSlug(name: string) { const base = slugify(name); const [x] = await db.select({ id: products.id }).from(products).where(eq(products.slug, base)); return x || ['moi'].includes(base) ? `${base}-${code(4).toLowerCase()}` : base; }
export const saveProduct = act(async (fd) => {
  const { workshop: w } = await actWorkshop(fd);
  const craft = String(fd.get('craft') ?? '');
  if (!isCraft(craft)) throw new Oops('Chọn nghề của sản phẩm.');
  const pics = [...new Set(fd.getAll('images').map(String).filter(isId))].slice(0, 8);
  if (pics.length) { const n = (await db.select({ id: images.id }).from(images).where(inArray(images.id, pics))).length; if (n !== pics.length) throw new Oops('Có ảnh chưa tải xong. Thử thêm lại ảnh.'); }
  const artisanId = uid(fd, 'artisan');
  if (artisanId && !(await db.select({ id: artisans.id }).from(artisans).where(and(eq(artisans.id, artisanId), eq(artisans.workshopId, w.id)))).length) throw new Oops('Nghệ nhân không thuộc xưởng này.');
  const titles = fd.getAll('step_title').map((s) => String(s).trim()), details = fd.getAll('step_detail').map((s) => String(s).trim());
  const shots = fd.getAll('step_image').map(String);
  const tE = fd.getAll('stepEn_title').map((s) => String(s).trim()), dE = fd.getAll('stepEn_detail').map((s) => String(s).trim());
  const both = titles.map((title, i) => ({ vi: { title: (title || details[i]?.slice(0, 40) || '').slice(0, 80), detail: (details[i] ?? '').slice(0, 500), ...(isId(shots[i] ?? '') ? { image: shots[i] } : {}) }, en: { title: (tE[i] ?? '').slice(0, 100), detail: (dE[i] ?? '').slice(0, 700) } })).filter((s) => s.vi.title).slice(0, 10);
  const steps = both.map((s) => s.vi), stepsEn = both.map((s) => s.en);
  const used = [...new Set(steps.flatMap((s) => s.image ?? []))];
  if (used.length && (await db.select({ id: images.id }).from(images).where(inArray(images.id, used))).length !== used.length) throw new Oops('Có ảnh công đoạn chưa tải xong. Thử thêm lại ảnh.');
  const status = fd.get('go') === 'draft' ? 'draft' as const : 'pending' as const;
  const pair = (k: string, label: string, max: number, required = false) => ({ [k]: str(fd, k, label, { max, required }), [`${k}En`]: str(fd, `${k}En`, `${label} tiếng Anh`, { max: Math.round(max * 1.3) }) });
  const text = { ...pair('name', 'tên sản phẩm', 120, true), ...pair('summary', 'mô tả ngắn', 300), ...pair('story', 'câu chuyện', 4000), ...pair('origin', 'nguồn gốc', 3000), ...pair('pattern', 'hoa văn', 1200), ...pair('source', 'nguồn nguyên liệu', 600), ...pair('materials', 'chất liệu', 300), ...pair('technique', 'kỹ thuật', 300), ...pair('dimensions', 'kích thước', 120), ...pair('usage', 'cách dùng', 1200), ...pair('care', 'cách bảo quản', 900) } as Record<(typeof TEXTS)[number][0] | `${(typeof TEXTS)[number][0]}En`, string>;
  if (status === 'pending') {
    const need = [[!pics.length, 'một ảnh', 'a photo'], [!text.summary, 'mô tả ngắn', 'a short description'], [!text.materials, 'chất liệu', 'the materials']].filter(([x]) => x) as [boolean, string, string][];
    const miss = [...TEXTS.filter(([k]) => text[k] && !text[`${k}En`]).map(([, vi, en]) => [vi, en]), ...steps.flatMap((s, i) => (!stepsEn[i].title || (s.detail && !stepsEn[i].detail) ? [[`Bước ${i + 1}`, `Step ${i + 1}`]] : []))];
    // Báo hết một lượt, người bán khỏi phải bấm gửi nhiều lần.
    if (need.length || miss.length) throw new Oops(L([need.length ? `Chưa gửi được, còn thiếu: ${need.map((m) => m[1]).join(', ')}.` : '', miss.length ? `Còn thiếu tiếng Anh ở: ${miss.map((m) => m[0]).join(', ')}. Bấm Dịch giúp rồi đọc lại.` : '', 'Chưa xong thì bấm Lưu nháp để làm sau.'].filter(Boolean).join(' '), [need.length ? `Please add: ${need.map((m) => m[2]).join(', ')}.` : '', miss.length ? `English is missing for: ${miss.map((m) => m[1]).join(', ')}. Use the translate button and read it over.` : '', 'You can also save a draft and finish later.'].filter(Boolean).join(' ')));
  }
  const v = {
    ...text, craft, artisanId, weight: str(fd, 'weight', 'khối lượng', { max: 60 }), makingDays: int(fd, 'makingDays', 'số ngày làm', { max: 3650 }), steps, stepsEn, ocop: int(fd, 'ocop', 'hạng OCOP', { min: 3, max: 5 }),
    status, reviewNote: null, submittedAt: status === 'pending' ? new Date() : null, updatedAt: new Date(),
  };
  const id = uid(fd, 'id');
  // Chưa đăng và chưa cấp hộ chiếu thì đường dẫn đổi theo tên. Đăng rồi thì giữ nguyên để đường dẫn cũ còn dùng được.
  const [old] = id ? await db.select({ name: products.name, live: products.publishedAt, n: sql<number>`(select count(*)::int from ${passports} x where x.product_id = ${id})` }).from(products).where(and(eq(products.id, id), eq(products.workshopId, w.id))) : [];
  const slug = !id || (old && old.name !== text.name && !old.live && !old.n) ? await productSlug(text.name) : null;
  const pid = await db.transaction(async (tx) => {
    let x = id;
    if (id) {
      const [r] = await tx.update(products).set({ ...v, ...(slug ? { slug } : {}) }).where(and(eq(products.id, id), eq(products.workshopId, w.id))).returning({ id: products.id });
      if (!r) throw new Oops('Không tìm thấy sản phẩm.');
      await tx.delete(productImages).where(eq(productImages.productId, id));
    } else [{ id: x }] = await tx.insert(products).values({ ...v, workshopId: w.id, slug }).returning({ id: products.id });
    if (pics.length) await tx.insert(productImages).values(pics.map((imageId, position) => ({ productId: x!, imageId, position })));
    return x!;
  });
  if (status === 'pending') await notify(await admins(), { title: 'Có sản phẩm chờ duyệt', body: `${text.name}, ${w.name}`, href: `/quan-tri/san-pham/${pid}` });
  redirect(`/xuong/${w.slug}/san-pham/${pid}`);
});
export const setProduct = act(async (fd) => {
  const { workshop: w } = await actWorkshop(fd);
  const id = mustId(fd), to = String(fd.get('to'));
  const where = and(eq(products.id, id), eq(products.workshopId, w.id));
  if (to === 'delete') {
    const [{ n }] = await db.select({ n: count() }).from(passports).where(eq(passports.productId, id));
    if (n) throw new Oops('Sản phẩm đã có hộ chiếu nên không xóa được. Bạn có thể ẩn đi.');
    await db.delete(products).where(where);
    redirect(`/xuong/${w.slug}/san-pham`);
  }
  if (to !== 'active' && to !== 'archived') throw new Oops('Thao tác không hợp lệ.');
  // Chỉ bật lại được sản phẩm đã qua duyệt rồi ẩn đi. Nháp phải gửi duyệt.
  const [r] = await db.update(products).set({ status: to }).where(and(where, eq(products.status, to === 'active' ? 'archived' : 'active'))).returning({ id: products.id });
  if (!r) throw new Oops('Sản phẩm này cần được CHẠM duyệt trước.');
});
/* ---------- Hộ chiếu ---------- */
export const issue = act(async (fd) => {
  const { workshop: w, user } = await actWorkshop(fd, { approved: true });
  const madeOn = str(fd, 'madeOn', 'ngày làm xong', { required: true });
  if (!/^\d{4}-\d{2}-\d{2}$/.test(madeOn) || Number.isNaN(Date.parse(madeOn))) throw new Oops('Ngày làm xong chưa đúng.');
  if (madeOn > today()) throw new Oops('Ngày làm xong không thể ở tương lai.');
  const b = await issueBatch({ workshopId: w.id, productId: mustId(fd, 'product'), quantity: int(fd, 'quantity', 'số lượng', { min: 1, required: true })!, madeOn, note: str(fd, 'note', 'ghi chú', { max: 200 }), userId: user.id });
  redirect(`/xuong/${w.slug}/ho-chieu/lo/${b.id}?moi=1`);
});
export const recall = act(async (fd) => {
  const { workshop: w, user } = await actWorkshop(fd, { owner: true });
  const id = mustId(fd), back = fd.get('to') === 'active';
  const note = str(fd, 'note', 'lý do', { max: 300, required: !back });
  await db.transaction(async (tx) => {
    const [p] = await tx.update(passports).set({ status: back ? 'active' : 'recalled', recallNote: back ? null : note }).where(and(eq(passports.id, id), eq(passports.workshopId, w.id), eq(passports.status, back ? 'recalled' : 'active'))).returning();
    if (!p) throw new Oops('Hộ chiếu vừa đổi trạng thái. Tải lại trang.');
    await addEvent(tx, p, back ? 'restored' : 'recalled', note, user.id);
    if (p.ownerId && !back) await notify([p.ownerId], { title: L('Một món đồ của bạn bị thu hồi hộ chiếu', 'The passport of one of your pieces was recalled'), body: note, href: `/p/${p.code}` }, tx);
  });
  return { ok: back ? 'Đã khôi phục hộ chiếu.' : 'Đã thu hồi hộ chiếu.' };
});
export const attachNfc = act(async (fd) => {
  const { workshop: w, user } = await actWorkshop(fd, { approved: true });
  if (!(await planOf(w.id)).nfc) throw new Oops('Tem NFC có trong gói Pro và Export. Nâng gói để dùng.');
  const u = cleanUid(str(fd, 'uid', 'số chip', { required: true }));
  if (u.length !== 14) throw new Oops('Số chip gồm 14 ký tự, chữ số 0–9 và chữ A–F.');
  await db.transaction(async (tx) => {
    const [p] = await tx.select().from(passports).where(and(eq(passports.id, mustId(fd)), eq(passports.workshopId, w.id)));
    if (!p) throw new Oops('Không tìm thấy hộ chiếu.');
    await attachTag(tx, { uid: u, passport: p, workshopId: w.id, userId: user.id });
  });
  return { ok: 'Đã gắn tem NFC.' };
});

/* ---------- Gói ---------- */
export const buyPlan = act(async (fd) => {
  const { workshop: w } = await actWorkshop(fd, { owner: true, approved: true });
  const plan = String(fd.get('plan') ?? '');
  if (!isPlan(plan)) throw new Oops('Chọn một gói.');
  await db.transaction(async (tx) => {
    await tx.select({ id: workshops.id }).from(workshops).where(eq(workshops.id, w.id)).for('update');
    await tx.delete(subscriptions).where(and(eq(subscriptions.workshopId, w.id), eq(subscriptions.status, 'pending')));
    await tx.insert(subscriptions).values({ workshopId: w.id, plan, amount: PLANS[plan].price, ref: 'CHAM' + code(6) });
  });
  await notify(await admins(), { title: 'Có đăng ký gói mới', body: `${w.name}, gói ${PLANS[plan].name}`, href: '/quan-tri/goi' });
});
export const dropPlan = act(async (fd) => {
  const { workshop: w } = await actWorkshop(fd, { owner: true });
  await db.delete(subscriptions).where(and(eq(subscriptions.workshopId, w.id), eq(subscriptions.status, 'pending')));
});
/** Chủ xưởng nhờ CHẠM: đặt tem, đặt chip, nhập liệu giúp. */
const HELP: Record<string, string> = { tem: 'Đặt tem in sẵn', nfc: 'Đặt chip NFC', nhap: 'Nhờ chụp ảnh, nhập sản phẩm', khac: 'Cần giúp' };
export const askHelp = act(async (fd) => {
  const { workshop: w, user } = await actWorkshop(fd), topic = HELP[String(fd.get('topic'))] ?? HELP.khac;
  await guard(`help:${user.id}`, 10, 86400);
  const detail = str(fd, 'detail', 'nội dung', { required: true, min: 5, max: 1200 });
  await db.insert(reports).values({ code: '', workshopId: w.id, reporterId: user.id, contact: w.phone, reason: 'other', detail: `${topic}\n${detail}` });
  await notify(await admins(), { title: `${w.name}: ${topic.toLowerCase()}`, body: detail.slice(0, 160), href: '/quan-tri/bao-cao' });
  return { ok: L('Đã gửi. CHẠM sẽ gọi lại cho xưởng, thường trong ngày làm việc.', 'Sent. We will call you back, usually the same working day.') };
});
/** Ghi chú riêng của xưởng trên từng chiếc: bán cho ai, ngày nào. Không hiện ra ngoài. */
export const saveNote = act(async (fd) => {
  const { workshop: w } = await actWorkshop(fd);
  await db.update(passports).set({ note: str(fd, 'note', 'ghi chú', { max: 500 }) }).where(and(eq(passports.id, mustId(fd)), eq(passports.workshopId, w.id)));
  return { ok: L('Đã lưu ghi chú.', 'Note saved.') };
});
