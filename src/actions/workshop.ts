'use server';
import { and, count, eq, gt, inArray, isNull, ne } from 'drizzle-orm';
import { redirect } from 'next/navigation';
import { artisans, db, images, invites, members, orders, passports, productImages, products, subscriptions, villages, workshops } from '@/db';
import { act } from '@/lib/act';
import { actUser, actWorkshop } from '@/lib/auth';
import { isCraft, isPlan, PLANS, PROVINCES, today } from '@/lib/format';
import { guard } from '@/lib/limit';
import { admins, notify } from '@/lib/notify';
import { cancel, finish, move } from '@/lib/orders';
import { addEvent, issueBatch, planOf } from '@/lib/passport';
import { attachTag, cleanUid } from '@/lib/tag';
import { L } from '@/lib/fmt';
import { code, int, isId, mustId, normPhone, Oops, sha, slugify, str, token, uid } from '@/lib/util';
import { BANKS } from '@/lib/vietqr';

/* ---------- Hồ sơ cơ sở ---------- */
async function profile(fd: FormData) {
  const craft = String(fd.get('craft') ?? ''), province = String(fd.get('province') ?? '');
  if (!isCraft(craft)) throw new Oops('Chọn nghề của cơ sở.');
  if (!PROVINCES.includes(province)) throw new Oops('Chọn tỉnh thành.');
  const phone = normPhone(str(fd, 'phone', 'số điện thoại', { required: true }));
  if (!phone) throw new Oops('Số điện thoại chưa đúng. Cần 10 số, bắt đầu bằng 0.');
  const villageId = uid(fd, 'village');
  if (villageId) { const [v] = await db.select({ id: villages.id }).from(villages).where(eq(villages.id, villageId)); if (!v) throw new Oops('Làng nghề không còn trong danh sách.'); }
  return {
    name: str(fd, 'name', 'tên cơ sở', { required: true, min: 3, max: 80 }), craft, province, phone, villageId,
    address: str(fd, 'address', 'địa chỉ', { required: true, min: 5, max: 200 }),
    about: str(fd, 'about', 'giới thiệu', { max: 2000 }), founded: int(fd, 'founded', 'năm thành lập', { min: 1000, max: new Date().getFullYear() }),
    coverId: uid(fd, 'cover'),
  };
}
export const createWorkshop = act(async (fd) => {
  const u = await actUser();
  await guard(`ws:${u.id}`, 5, 86400);
  const p = await profile(fd);
  const [{ n }] = await db.select({ n: count() }).from(workshops).where(eq(workshops.ownerId, u.id));
  if (n >= 5) throw new Oops('Mỗi tài khoản mở tối đa 5 cơ sở.');
  const base = slugify(p.name);
  const slug = await db.transaction(async (tx) => {
    let s = base;
    const RESERVED = ['mo', 'moi', 'canh-bao', 'don'];
    while (RESERVED.includes(s) || (await tx.select({ id: workshops.id }).from(workshops).where(eq(workshops.slug, s))).length) s = `${base}-${code(4).toLowerCase()}`;
    const [w] = await tx.insert(workshops).values({ ...p, slug: s, ownerId: u.id }).returning();
    await tx.insert(members).values({ workshopId: w.id, userId: u.id, role: 'owner' });
    return s;
  });
  await notify(await admins(), { title: 'Có cơ sở mới chờ duyệt', body: p.name, href: '/quan-tri/co-so' });
  redirect(`/xuong/${slug}`);
});
export const saveWorkshop = act(async (fd) => {
  const { workshop: w } = await actWorkshop(fd, { owner: true });
  const p = await profile(fd);
  const again = w.status === 'rejected';
  await db.update(workshops).set({ ...p, ...(again ? { status: 'pending' as const, reviewNote: null } : {}) }).where(eq(workshops.id, w.id));
  if (again) await notify(await admins(), { title: 'Cơ sở gửi lại hồ sơ', body: p.name, href: '/quan-tri/co-so' });
  return { ok: again ? 'Đã gửi lại hồ sơ để duyệt.' : 'Đã lưu hồ sơ.' };
});
export const saveBank = act(async (fd) => {
  const { workshop: w } = await actWorkshop(fd, { owner: true });
  const bankBin = String(fd.get('bank') ?? '');
  if (!bankBin) { await db.update(workshops).set({ bankBin: null, bankAccount: null, bankHolder: null }).where(eq(workshops.id, w.id)); return { ok: 'Đã bỏ nhận chuyển khoản.' }; }
  if (!BANKS[bankBin]) throw new Oops('Chọn ngân hàng trong danh sách.');
  const bankAccount = str(fd, 'account', 'số tài khoản', { required: true }).replace(/\s/g, '');
  if (!/^[0-9A-Za-z]{6,19}$/.test(bankAccount)) throw new Oops('Số tài khoản chưa đúng.');
  await db.update(workshops).set({ bankBin, bankAccount, bankHolder: str(fd, 'holder', 'tên chủ tài khoản', { required: true, max: 60 }).toUpperCase() }).where(eq(workshops.id, w.id));
  return { ok: 'Đã lưu tài khoản nhận tiền.' };
});

/* ---------- Nghệ nhân, thành viên ---------- */
export const saveArtisan = act(async (fd) => {
  const { workshop: w } = await actWorkshop(fd);
  const v = { name: str(fd, 'name', 'tên nghệ nhân', { required: true, max: 80 }), title: str(fd, 'title', 'danh hiệu', { max: 80 }), birthYear: int(fd, 'birth', 'năm sinh', { min: 1900, max: new Date().getFullYear() - 10 }), bio: str(fd, 'bio', 'tiểu sử', { max: 2000 }), imageId: uid(fd, 'image') };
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
    if (!i) throw new Oops('Lời mời đã dùng hoặc hết hạn. Nhờ chủ cơ sở gửi lại.');
    await tx.insert(members).values({ workshopId: i.workshopId, userId: u.id, role: 'staff' }).onConflictDoNothing();
    const [w] = await tx.select().from(workshops).where(eq(workshops.id, i.workshopId));
    await notify([w.ownerId], { title: `${u.name} đã tham gia ${w.name}`, href: `/xuong/${w.slug}/thanh-vien` }, tx);
    return w.slug;
  });
  redirect(`/xuong/${slug}`);
});
export const removeMember = act(async (fd) => {
  const { workshop: w, user, isOwner } = await actWorkshop(fd);
  const id = mustId(fd);
  if (id !== user.id && !isOwner) throw new Oops('Chỉ chủ cơ sở mới gỡ được thành viên.');
  await db.delete(members).where(and(eq(members.workshopId, w.id), eq(members.userId, id), ne(members.role, 'owner')));
  if (id === user.id) redirect('/tai-khoan');
  return { ok: 'Đã gỡ thành viên.' };
});

/* ---------- Sản phẩm ---------- */
export const saveProduct = act(async (fd) => {
  const { workshop: w } = await actWorkshop(fd);
  const craft = String(fd.get('craft') ?? '');
  if (!isCraft(craft)) throw new Oops('Chọn nghề của sản phẩm.');
  const pics = [...new Set(fd.getAll('images').map(String).filter(isId))].slice(0, 6);
  if (pics.length) { const n = (await db.select({ id: images.id }).from(images).where(inArray(images.id, pics))).length; if (n !== pics.length) throw new Oops('Có ảnh chưa tải xong. Thử thêm lại ảnh.'); }
  const artisanId = uid(fd, 'artisan');
  if (artisanId && !(await db.select({ id: artisans.id }).from(artisans).where(and(eq(artisans.id, artisanId), eq(artisans.workshopId, w.id)))).length) throw new Oops('Nghệ nhân không thuộc cơ sở này.');
  const titles = fd.getAll('step_title').map((s) => String(s).trim()), details = fd.getAll('step_detail').map((s) => String(s).trim());
  const steps = titles.map((title, i) => ({ title: (title || details[i]?.slice(0, 40) || '').slice(0, 80), detail: (details[i] ?? '').slice(0, 500) })).filter((s) => s.title).slice(0, 10);
  const forSale = fd.get('forSale') === 'on';
  const price = int(fd, 'price', 'giá bán', { min: 1000, max: 1_000_000_000 });
  const status = fd.get('go') === 'draft' ? 'draft' as const : 'pending' as const;
  const v = {
    name: str(fd, 'name', 'tên sản phẩm', { required: true, min: 3, max: 120 }), nameEn: str(fd, 'nameEn', 'tên tiếng Anh', { max: 120 }), craft, artisanId,
    summary: str(fd, 'summary', 'mô tả ngắn', { max: 300 }), summaryEn: str(fd, 'summaryEn', 'mô tả tiếng Anh', { max: 300 }), story: str(fd, 'story', 'câu chuyện', { max: 4000 }),
    materials: str(fd, 'materials', 'chất liệu', { max: 300, required: status === 'pending' }), technique: str(fd, 'technique', 'kỹ thuật', { max: 300 }), dimensions: str(fd, 'dimensions', 'kích thước', { max: 100 }),
    weight: str(fd, 'weight', 'khối lượng', { max: 60 }), care: str(fd, 'care', 'cách bảo quản', { max: 600 }), makingDays: int(fd, 'makingDays', 'số ngày làm', { max: 3650 }), steps,
    pattern: str(fd, 'pattern', 'hoa văn', { max: 300 }), source: str(fd, 'source', 'nguồn nguyên liệu', { max: 300 }), ocop: int(fd, 'ocop', 'hạng OCOP', { min: 3, max: 5 }),
    storyEn: str(fd, 'storyEn', 'câu chuyện tiếng Anh', { max: 5000 }), materialsEn: str(fd, 'materialsEn', 'chất liệu tiếng Anh', { max: 400 }),
    price, stock: int(fd, 'stock', 'số lượng', { max: 100_000 }) ?? 0, forSale, status, reviewNote: null, submittedAt: status === 'pending' ? new Date() : null, updatedAt: new Date(),
  };
  if (status === 'pending' && !pics.length) throw new Oops('Thêm ít nhất một ảnh trước khi gửi duyệt. Hoặc bấm Lưu nháp.');
  if (forSale && price == null) throw new Oops('Nhập giá bán, hoặc tắt mục bán trên CHẠM.');
  const id = uid(fd, 'id');
  const pid = await db.transaction(async (tx) => {
    let x = id;
    if (id) {
      const [r] = await tx.update(products).set(v).where(and(eq(products.id, id), eq(products.workshopId, w.id))).returning({ id: products.id });
      if (!r) throw new Oops('Không tìm thấy sản phẩm.');
      await tx.delete(productImages).where(eq(productImages.productId, id));
    } else [{ id: x }] = await tx.insert(products).values({ ...v, workshopId: w.id }).returning({ id: products.id });
    if (pics.length) await tx.insert(productImages).values(pics.map((imageId, position) => ({ productId: x!, imageId, position })));
    return x!;
  });
  if (status === 'pending') await notify(await admins(), { title: 'Có sản phẩm chờ duyệt', body: `${v.name}, ${w.name}`, href: `/quan-tri/san-pham/${pid}` });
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
export const setStock = act(async (fd) => {
  const { workshop: w } = await actWorkshop(fd);
  await db.update(products).set({ stock: int(fd, 'stock', 'số lượng', { max: 100_000, required: true })!, price: int(fd, 'price', 'giá bán', { min: 1000, max: 1_000_000_000, required: true }) }).where(and(eq(products.id, mustId(fd)), eq(products.workshopId, w.id)));
  return { ok: 'Đã cập nhật.' };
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

/* ---------- Đơn hàng ---------- */
async function theirOrder(fd: FormData, workshopId: string) {
  const o = await db.query.orders.findFirst({ where: and(eq(orders.id, mustId(fd)), eq(orders.workshopId, workshopId)), with: { items: true } });
  if (!o) throw new Oops('Không tìm thấy đơn hàng.');
  return o;
}
export const confirmOrder = act(async (fd) => {
  const { workshop: w } = await actWorkshop(fd), o = await theirOrder(fd, w.id);
  await db.transaction((tx) => move(tx, o.id, ['pending'], { status: 'confirmed', confirmedAt: new Date() }));
  await notify([o.buyerId], { title: L(`${w.name} đã nhận đơn ${o.code}`, `${w.name} confirmed order ${o.code}`), body: L('Cơ sở đang chuẩn bị hàng.', 'Your items are being prepared.'), href: `/don/${o.code}` });
});
export const markPaid = act(async (fd) => {
  const { workshop: w } = await actWorkshop(fd), o = await theirOrder(fd, w.id);
  await db.update(orders).set({ paidAt: new Date() }).where(and(eq(orders.id, o.id), isNull(orders.paidAt)));
  await notify([o.buyerId], { title: L(`Đã nhận tiền đơn ${o.code}`, `Payment received for order ${o.code}`), href: `/don/${o.code}` });
});
export const shipOrder = act(async (fd) => {
  const { workshop: w, user } = await actWorkshop(fd), o = await theirOrder(fd, w.id);
  if (o.payment === 'bank' && !o.paidAt) throw new Oops('Đơn chuyển khoản chưa được đánh dấu đã nhận tiền.');
  const picked = o.items.map((i) => ({ item: i, ids: fd.getAll(`pp_${i.id}`).map(String).filter(isId) }));
  const all = picked.flatMap((p) => p.ids);
  if (new Set(all).size !== all.length) throw new Oops('Một hộ chiếu đang được chọn hai lần.');
  await db.transaction(async (tx) => {
    await move(tx, o.id, ['confirmed'], { status: 'shipping', shippedAt: new Date(), carrier: str(fd, 'carrier', 'đơn vị giao', { max: 60 }) || null, tracking: str(fd, 'tracking', 'mã vận đơn', { max: 60 }) || null });
    for (const { item, ids } of picked) for (const id of ids) {
      const [p] = await tx.update(passports).set({ orderItemId: item.id }).where(and(eq(passports.id, id), eq(passports.workshopId, w.id), eq(passports.productId, item.productId ?? id), eq(passports.status, 'active'), isNull(passports.ownerId), isNull(passports.orderItemId))).returning();
      if (!p) throw new Oops('Có hộ chiếu vừa được dùng cho đơn khác. Tải lại trang rồi chọn lại.');
      await addEvent(tx, p, 'shipped', '', user.id);
    }
  });
  await notify([o.buyerId], { title: L(`Đơn ${o.code} đang trên đường giao`, `Order ${o.code} is on its way`), href: `/don/${o.code}` });
});
export const finishOrder = act(async (fd) => {
  const { workshop: w } = await actWorkshop(fd), o = await theirOrder(fd, w.id);
  await db.transaction((tx) => finish(tx, o.id));
  await notify([o.buyerId], { title: L(`Đơn ${o.code} đã giao xong`, `Order ${o.code} was delivered`), body: L('Bạn có thể đánh giá sản phẩm.', 'You can now review the products.'), href: `/don/${o.code}` });
});
export const cancelOrder = act(async (fd) => {
  const { workshop: w } = await actWorkshop(fd), o = await theirOrder(fd, w.id);
  const reason = str(fd, 'reason', 'lý do', { required: true, max: 200 });
  await db.transaction((tx) => cancel(tx, o.id, ['pending', 'confirmed', 'shipping'], reason));
  await notify([o.buyerId], { title: L(`Đơn ${o.code} đã bị hủy`, `Order ${o.code} was cancelled`), body: L(reason + (o.paidAt ? ' Cơ sở sẽ hoàn tiền cho bạn.' : ''), reason + (o.paidAt ? ' The workshop will refund you.' : '')), href: `/don/${o.code}` });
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
