'use server';
import { and, count, desc, eq, inArray, ne, sql } from 'drizzle-orm';
import { redirect } from 'next/navigation';
import { claimRequests, comments, db, follows, images, inquiries, nfcTags, passports, posts, products, reactions, users, villages, workshops } from '@/db';
import { act } from '@/lib/act';
import { actAdmin, actUser, actWorkshop, clientIp, getUser } from '@/lib/auth';
import { L } from '@/lib/fmt';
import { isCraft, today } from '@/lib/format';
import { guard } from '@/lib/limit';
import { simulateTap } from '@/lib/nfc';
import { log } from '@/lib/audit';
import { admins, notify, staffOf } from '@/lib/notify';
import { addEvent, cleanCode, settle } from '@/lib/passport';
import { isKind } from '@/lib/posts';
import { nfcMaster } from '@/lib/tap';
import { code, int, mustId, Oops, slugify, str, uid } from '@/lib/util';

/* ---------- Bài viết ---------- */
const mySlug = async (title: string, id?: string) => {
  const base = slugify(title).slice(0, 70);
  const [x] = await db.select({ id: posts.id }).from(posts).where(and(eq(posts.slug, base), id ? ne(posts.id, id) : undefined));
  return x ? `${base}-${code(4).toLowerCase()}` : base;
};
/** Nơi người viết mở lại bài của mình. */
const mine = async (p: { id: string; workshopId: string | null }) => { if (!p.workshopId) return `/viet/${p.id}`; const [w] = await db.select({ slug: workshops.slug }).from(workshops).where(eq(workshops.id, p.workshopId)); return `/xuong/${w?.slug}/bai-viet/${p.id}`; };
/** Lưu bài. Người viết là chính mình, một xưởng, hoặc ban biên tập CHẠM (quản trị viên, đăng thẳng). */
export const savePost = act(async (fd) => {
  const u = await actUser(), id = uid(fd, 'id'), go = String(fd.get('go')), slug = String(fd.get('w') ?? '');
  const w = slug ? (await actWorkshop(fd)).workshop : null;
  const [old] = id ? await db.select().from(posts).where(eq(posts.id, id)) : [];
  if (id && !old) throw new Oops(L('Không tìm thấy bài này.', 'We could not find this post.'));
  const admin = fd.get('as') === 'cham';
  if (admin) await actAdmin();
  const adminUpdate = admin && go === 'update';
  if (go === 'update' && (!admin || !old || slug)) throw new Oops(L('Bạn không sửa được bài này.', 'You cannot edit this post.'));
  if (old && !admin && !(w ? old.workshopId === w.id : old.authorId === u.id && !old.workshopId)) throw new Oops(L('Bạn không sửa được bài này.', 'You cannot edit this post.'));
  // Admin edit always keeps moderation state; only editorial drafts may be published explicitly.
  if (admin && old && !adminUpdate) {
    const [author] = old.authorId ? await db.select({ role: users.role }).from(users).where(eq(users.id, old.authorId)) : [];
    if (go !== 'send' || old.status !== 'draft' || old.workshopId || old.authorId && author?.role !== 'admin')
      throw new Oops(L('Dùng nút Lưu thay đổi để sửa bài này.', 'Use Save changes to edit this post.'));
  }
  if (admin && old && (String(fd.get('seen')) !== old.updatedAt.toISOString() || String(fd.get('statusSeen')) !== old.status))
    throw new Oops(L('Bài vừa được sửa hoặc đổi trạng thái. Tải lại trước khi lưu.', 'The post has changed. Reload before saving.'));
  const kind = String(fd.get('kind') ?? ''), craft = String(fd.get('craft') ?? '');
  if (!isKind(kind)) throw new Oops(L('Chọn loại bài viết.', 'Choose a type of post.'));
  const draft = go === 'draft' || adminUpdate && old?.status === 'draft';
  // Bài cộng đồng viết bằng tiếng Anh thì không bắt viết thêm tiếng Việt.
  if (!w && !admin) for (const k of ['title', 'excerpt', 'body']) if (!String(fd.get(k) ?? '').trim() && String(fd.get(`${k}En`) ?? '').trim()) fd.set(k, String(fd.get(`${k}En`)));
  if (!draft && /\[(?:Chú thích ảnh|Caption)\]|^#+ (?:Tên mục|Section title)\s*$|\*\*(?:chữ đậm|bold)\*\*|\]\(https:\/\/\)/m.test(`${fd.get('body')}\n${fd.get('bodyEn')}`)) throw new Oops(L('Bài còn chữ mẫu như “Chú thích ảnh” hoặc “Tên mục”. Thay bằng chữ của bạn hoặc xóa đi.', 'The post still has sample text such as “Caption” or “Section title”. Please replace or remove it.'));
  const v = {
    kind, craft: isCraft(craft) ? craft : '', villageId: uid(fd, 'village'), coverId: uid(fd, 'cover'),
    title: str(fd, 'title', 'tiêu đề', { required: true, min: 6, max: 140 }), titleEn: str(fd, 'titleEn', 'tiêu đề tiếng Anh', { max: 160 }),
    excerpt: str(fd, 'excerpt', 'tóm tắt', { max: 300 }), excerptEn: str(fd, 'excerptEn', 'tóm tắt tiếng Anh', { max: 320 }),
    body: str(fd, 'body', 'nội dung', { required: !draft, min: draft ? 0 : 80, max: 20000 }), bodyEn: str(fd, 'bodyEn', 'nội dung tiếng Anh', { max: 24000 }),
    tags: [...new Set(str(fd, 'tags', 'từ khóa', { max: 200 }).split(',').map((x) => x.trim().replace(/^#/, '')).filter(Boolean))].slice(0, 6), updatedAt: new Date(),
  };
  if (v.villageId && !(await db.select({ id: villages.id }).from(villages).where(eq(villages.id, v.villageId))).length) v.villageId = null;
  if (v.coverId && !(await db.select({ id: images.id }).from(images).where(and(eq(images.id, v.coverId), eq(images.secret, false)))).length)
    throw new Oops(L('Ảnh bìa không hợp lệ. Chọn ảnh khác.', 'Invalid cover photo. Choose another image.'));
  // Bài của xưởng phải có đủ hai thứ tiếng, vì khách nước ngoài đọc cùng một trang.
  if (!draft && (w || admin && !adminUpdate) && (!v.titleEn || !v.bodyEn || (v.excerpt && !v.excerptEn))) throw new Oops(L('Bài của xưởng cần đủ tiếng Việt và tiếng Anh trước khi đăng. Bạn có thể Lưu nháp.', 'Workshop posts need both Vietnamese and English before publishing. You can save a draft.'));
  // Updating a submitted or published post must not republish, reset moderation, or change authorship/URL.
  if (adminUpdate && old) {
    await db.transaction(async (tx) => {
      const [current] = await tx.select().from(posts).where(eq(posts.id, old.id)).for('update');
      if (!current || current.updatedAt.toISOString() !== old.updatedAt.toISOString() || current.status !== old.status)
        throw new Oops(L('Bài vừa được sửa hoặc đổi trạng thái. Tải lại trước khi lưu.', 'The post has changed. Reload before saving.'));
      await tx.update(posts).set(v).where(eq(posts.id, old.id));
      await log(u.id, 'Sửa bài', v.title, { href: `/quan-tri/noi-dung/${old.id}`, detail: `Giữ trạng thái ${old.status}` }, tx);
    });
    redirect(`/quan-tri/noi-dung/${old.id}?luu=1`);
  }
  if (draft && old?.status === 'published') throw new Oops(L('Bài đang ở trên trang, lưu nháp sẽ làm bài biến mất. Bấm Đăng để cập nhật, hoặc ẩn bài trước nếu muốn sửa lâu.', 'This post is live, so saving it as a draft would take it offline. Submit the update, or hide the post first.'));
  const status = draft ? 'draft' as const : admin ? 'published' as const : 'pending' as const;
  const extra = { status, reviewNote: null, ...(status === 'published' ? { publishedAt: old?.publishedAt ?? new Date() } : {}) };
  let pid = id;
  if (old) await db.update(posts).set({ ...v, ...extra, ...(old.publishedAt ? {} : { slug: await mySlug(v.title, old.id) }) }).where(eq(posts.id, old.id));
  else {
    await guard(`post:${u.id}`, 20, 86400);
    [{ id: pid }] = await db.insert(posts).values({ ...v, ...extra, slug: await mySlug(v.title), authorId: u.id, workshopId: w?.id }).returning({ id: posts.id });
  }
  if (status === 'pending') await notify(await admins(), { title: 'Có bài viết chờ duyệt', body: v.title, href: `/quan-tri/noi-dung/${pid}` });
  redirect(admin ? `/quan-tri/noi-dung/${pid}?luu=1` : w ? `/xuong/${w.slug}/bai-viet/${pid}?luu=1` : `/viet/${pid}?luu=1`);
});
export const deletePost = act(async (fd) => {
  const u = await actUser(), id = mustId(fd), slug = String(fd.get('w') ?? ''), w = slug ? (await actWorkshop(fd)).workshop : null;
  const [p] = await db.delete(posts).where(and(eq(posts.id, id), u.role === 'admin' ? undefined : w ? eq(posts.workshopId, w.id) : eq(posts.authorId, u.id))).returning({ id: posts.id, title: posts.title, titleEn: posts.titleEn, authorId: posts.authorId, workshopId: posts.workshopId });
  if (!p) throw new Oops(L('Bạn không xóa được bài này.', 'You cannot delete this post.'));
  const byAdmin = u.role === 'admin' && fd.get('as') === 'cham', whose = p.workshopId ? await staffOf(p.workshopId) : p.authorId && p.authorId !== u.id ? [p.authorId] : [];
  if (byAdmin) { await notify(whose, { title: L(`Bài “${p.title}” đã bị CHẠM xóa`, `CHẠM removed your post “${p.titleEn || p.title}”`), body: str(fd, 'note', 'lý do', { max: 300 }) }); await log(u.id, 'Xóa bài', p.title); }
  redirect(u.role === 'admin' && fd.get('as') === 'cham' ? '/quan-tri/noi-dung' : w ? `/xuong/${w.slug}/bai-viet` : '/viet');
});
export const reviewPost = act(async (fd) => {
  const me = await actAdmin();
  const id = mustId(fd), go = String(fd.get('go'));
  const [p] = await db.select().from(posts).where(eq(posts.id, id));
  if (!p) throw new Oops('Không tìm thấy bài này.');
  if (go === 'feature') { await db.update(posts).set({ featured: !p.featured }).where(eq(posts.id, id)); return { ok: p.featured ? 'Đã bỏ ghim.' : 'Đã ghim lên đầu trang Khám phá.' }; }
  if (go === 'hide' || go === 'show') { await db.update(posts).set({ status: go === 'hide' ? 'hidden' : 'published' }).where(eq(posts.id, id)); await notify(p.workshopId ? await staffOf(p.workshopId) : p.authorId ? [p.authorId] : [], { title: go === 'hide' ? L(`Bài “${p.title}” đã bị ẩn`, `Your post “${p.titleEn || p.title}” was hidden`) : L(`Bài “${p.title}” đã hiện lại`, `Your post “${p.titleEn || p.title}” is visible again`), body: str(fd, 'note', 'lý do', { max: 300 }), href: await mine(p) }); await log(me.id, go === 'hide' ? 'Ẩn bài' : 'Hiện lại bài', p.title, { href: `/quan-tri/noi-dung/${id}` }); return { ok: go === 'hide' ? 'Đã ẩn bài.' : 'Đã hiện lại.' }; }
  const to = p.workshopId ? await staffOf(p.workshopId) : p.authorId ? [p.authorId] : [];
  if (go === 'back') {
    const reviewNote = str(fd, 'note', 'điều cần sửa', { required: true, max: 500 });
    await db.update(posts).set({ status: 'rejected', reviewNote }).where(eq(posts.id, id));
    await notify(to, { title: L('Bài viết cần sửa', 'Your post needs changes'), body: reviewNote, href: await mine(p) });
    await log(me.id, 'Trả lại bài', p.title, { href: `/quan-tri/noi-dung/${id}`, detail: reviewNote });
    return { ok: 'Đã trả lại cho người viết.' };
  }
  if (String(fd.get('seen')) !== p.updatedAt.toISOString()) throw new Oops('Bài vừa được sửa. Tải lại trang để xem bản mới.');
  await db.update(posts).set({ status: 'published', reviewNote: null, publishedAt: p.publishedAt ?? new Date() }).where(eq(posts.id, id));
  const fans = p.workshopId && !p.publishedAt ? (await db.select({ id: follows.userId }).from(follows).where(eq(follows.workshopId, p.workshopId))).map((x) => x.id) : [];
  await notify(to, { title: L(`Bài “${p.title}” của bạn đã được đăng`, `Your post “${p.titleEn || p.title}” is live`), href: `/bai/${p.slug}` });
  await notify(fans.filter((x) => !to.includes(x)), { title: L(`Bài mới: ${p.title}`, `New post: ${p.titleEn || p.title}`), href: `/bai/${p.slug}` });
  await log(me.id, 'Duyệt bài', p.title, { href: `/quan-tri/noi-dung/${id}` });
  return { ok: 'Đã đăng bài.' };
});
export const comment = act(async (fd) => {
  const u = await actUser(), postId = mustId(fd), body = str(fd, 'body', 'bình luận', { required: true, min: 2, max: 1500 });
  await guard(`cm:${u.id}`, 20, 3600, L('Bạn bình luận hơi nhanh. Nghỉ một lát rồi viết tiếp nhé.', 'You are commenting quickly. Take a short break and try again.'));
  const [p] = await db.select().from(posts).where(and(eq(posts.id, postId), eq(posts.status, 'published')));
  if (!p) throw new Oops(L('Bài này không còn mở bình luận.', 'This post no longer takes comments.'));
  const img = uid(fd, 'image'), imageId = img && (await db.select({ id: images.id }).from(images).where(and(eq(images.id, img), eq(images.ownerId, u.id)))).length ? img : null;
  await db.insert(comments).values({ postId, userId: u.id, body, imageId });
  if (p.authorId && p.authorId !== u.id) await notify([p.authorId], { title: L(`${u.name} bình luận bài của bạn`, `${u.name} commented on your post`), body: body.slice(0, 120), href: `/bai/${p.slug}#binh-luan` });
});
export const dropComment = act(async (fd) => {
  const u = await actUser();
  const [c] = await db.delete(comments).where(and(eq(comments.id, mustId(fd)), u.role === 'admin' ? undefined : eq(comments.userId, u.id))).returning({ id: comments.id });
  if (!c) throw new Oops(L('Bạn không xóa được bình luận này.', 'You cannot delete this comment.'));
});
export const flagComment = act(async (fd) => {
  const u = await actUser(), id = mustId(fd);
  await guard(`bao:${u.id}`, 20, 86400);
  await guard(`bao:${u.id}:${id}`, 1, 86400 * 30, L('Bạn đã báo bình luận này rồi.', 'You already reported this comment.'));
  const [c] = await db.update(comments).set({ flags: sql`${comments.flags} + 1` }).where(eq(comments.id, id)).returning();
  if (!c) throw new Oops(L('Bình luận này không còn nữa.', 'This comment is gone.'));
  if (c.flags === 1) await notify(await admins(), { title: 'Có bình luận bị báo xấu', body: c.body.slice(0, 120), href: '/quan-tri/binh-luan' });
  return { ok: L('Đã báo cho CHẠM.', 'Reported to CHẠM.') };
});
export const moderateComment = act(async (fd) => {
  const me = await actAdmin(), id = mustId(fd), go = String(fd.get('go'));
  const [c] = go === 'ok' ? await db.update(comments).set({ flags: 0, hidden: false }).where(eq(comments.id, id)).returning() : await db.update(comments).set({ hidden: true }).where(eq(comments.id, id)).returning();
  if (c && go !== 'ok') { await notify([c.userId], { title: L('Một bình luận của bạn đã bị ẩn', 'One of your comments was hidden'), body: c.body.slice(0, 120) }); await log(me.id, 'Ẩn bình luận', c.body.slice(0, 80), { href: '/quan-tri/binh-luan' }); }
  return { ok: go === 'ok' ? 'Đã giữ lại bình luận.' : 'Đã ẩn bình luận.' };
});
export const react = act(async (fd) => {
  const u = await actUser(), postId = mustId(fd), kind = fd.get('kind') === 'save' ? 'save' as const : 'like' as const;
  const gone = await db.delete(reactions).where(and(eq(reactions.postId, postId), eq(reactions.userId, u.id), eq(reactions.kind, kind))).returning();
  if (!gone.length) await db.insert(reactions).values({ postId, userId: u.id, kind }).onConflictDoNothing();
});
export const follow = act(async (fd) => {
  const u = await actUser(), workshopId = mustId(fd);
  const gone = await db.delete(follows).where(and(eq(follows.workshopId, workshopId), eq(follows.userId, u.id))).returning();
  if (!gone.length) await db.insert(follows).values({ workshopId, userId: u.id }).onConflictDoNothing();
});

/* ---------- Hỏi xưởng, đặt lịch thăm ---------- */
export const ask = act(async (fd) => {
  await guard(`ask:${await clientIp()}`, 12, 3600);
  const u = await getUser(), workshopId = mustId(fd, 'workshop'), k = String(fd.get('kind')), kind = k === 'visit' || k === 'wholesale' ? k : 'question' as const;
  const [w] = await db.select().from(workshops).where(and(eq(workshops.id, workshopId), eq(workshops.status, 'approved')));
  if (!w) throw new Oops(L('Xưởng này tạm thời không nhận tin.', 'This workshop is not taking messages right now.'));
  const productId = uid(fd, 'product'), visitOn = kind === 'visit' ? str(fd, 'visitOn', 'ngày đến', { required: true }) : null;
  if (visitOn && (!/^\d{4}-\d{2}-\d{2}$/.test(visitOn) || visitOn < today())) throw new Oops(L('Ngày đến chưa đúng. Chọn từ hôm nay trở đi.', 'Please choose a date from today onwards.'));
  const contact = str(fd, 'contact', 'số điện thoại hoặc email', { max: 120, required: kind !== 'question' || !u });
  await db.insert(inquiries).values({ workshopId, productId, userId: u?.id, kind, name: str(fd, 'name', 'họ tên', { required: true, max: 80 }), contact: contact || (fd.has('contact') && !u?.guest ? '' : u?.phone || u?.email || ''), message: str(fd, 'message', 'nội dung', { required: true, min: 5, max: 1500 }), visitOn, people: kind === 'visit' ? int(fd, 'people', 'số người', { min: 1, max: 200 }) : null });
  await notify([...(await staffOf(workshopId)), ...(w.demo ? await admins() : [])], { title: { question: L('Có câu hỏi mới', 'New question'), visit: L('Có người xin đến thăm xưởng', 'New visit request'), wholesale: L('Có người hỏi mua số lượng lớn', 'New wholesale request') }[kind], body: String(fd.get('message')).slice(0, 120), href: `/xuong/${w.slug}/khach-hoi` });
  return { ok: kind === 'visit' ? L('Đã gửi. Xưởng sẽ liên hệ để chốt giờ.', 'Sent. The workshop will contact you to confirm a time.') : u ? L('Đã gửi cho xưởng. Trả lời sẽ hiện ở mục Tin nhắn và yêu cầu.', 'Sent. The answer will appear under Messages and requests.') : L('Đã gửi cho xưởng. Xưởng sẽ liên hệ theo số hoặc email bạn để lại.', 'Sent. The workshop will reply to the phone number or email you left.') };
});
export const answer = act(async (fd) => {
  const { workshop: w } = await actWorkshop(fd), id = mustId(fd);
  const reply = str(fd, 'reply', 'câu trả lời', { required: true, max: 2000 }), shown = fd.get('shown') === '1';
  const [q] = await db.update(inquiries).set({ reply, shown, status: 'answered', answeredAt: new Date() }).where(and(eq(inquiries.id, id), eq(inquiries.workshopId, w.id))).returning();
  if (!q) throw new Oops(L('Không tìm thấy tin này.', 'We could not find this message.'));
  if (q.shown && q.kind !== 'question') await db.update(inquiries).set({ shown: false }).where(eq(inquiries.id, id));
  if (q.userId) await notify([q.userId], { title: L(`${w.name} đã trả lời bạn`, `${w.name} replied to you`), body: reply.length > 200 ? `${reply.slice(0, 200)}…` : reply, href: '/tin-nhan' });
  return { ok: q.userId ? L('Đã gửi. Khách có thông báo.', 'Sent. The customer has been notified.') : L('Đã lưu câu trả lời. Khách này không có tài khoản nên không nhận được thông báo, bạn gọi hoặc nhắn họ nhé.', 'Saved. This customer has no account and cannot be notified, so please call or message them.') };
});
export const closeInquiry = act(async (fd) => {
  const { workshop: w } = await actWorkshop(fd);
  await db.update(inquiries).set({ status: 'closed' }).where(and(eq(inquiries.id, mustId(fd)), eq(inquiries.workshopId, w.id)));
});

/* ---------- Mất mã sở hữu ---------- */
export const askClaim = act(async (fd) => {
  const u = await actUser(), c = cleanCode(str(fd, 'code', 'mã hộ chiếu', { required: true }));
  await guard(`xin:${u.id}`, 6, 86400);
  const [p] = await db.select({ id: passports.id, w: passports.workshopId, owner: passports.ownerId, status: passports.status, slug: workshops.slug, s: passports.snapshot, serial: passports.serial }).from(passports).innerJoin(workshops, eq(workshops.id, passports.workshopId)).where(eq(passports.code, c));
  if (!p || p.status !== 'active') throw new Oops(L('Hộ chiếu này không nhận yêu cầu.', 'This passport cannot take requests.'));
  if (p.owner) throw new Oops(L('Món đồ này đã có chủ. Người chủ mới chuyển được cho bạn.', 'This piece already has an owner. Only they can pass it to you.'));
  if ((await db.select({ id: claimRequests.id }).from(claimRequests).where(and(eq(claimRequests.passportId, p.id), eq(claimRequests.userId, u.id), eq(claimRequests.status, 'open')))).length) throw new Oops(L('Bạn đã gửi yêu cầu cho món này. Xưởng đang xem.', 'You already sent a request for this piece. The workshop is looking at it.'));
  const imageId = uid(fd, 'image');
  if (imageId) await db.update(images).set({ secret: true }).where(and(eq(images.id, imageId), eq(images.ownerId, u.id)));
  if (!imageId) throw new Oops(L('Thêm một ảnh món đồ hoặc hóa đơn để xưởng đối chiếu.', 'Add a photo of the piece or the receipt so the workshop can check.'));
  await db.insert(claimRequests).values({ passportId: p.id, workshopId: p.w, userId: u.id, imageId, note: str(fd, 'note', 'lời nhắn', { required: true, min: 10, max: 600 }) });
  await notify(await staffOf(p.w), { title: L('Có người xin cấp lại mã sở hữu', 'Someone lost a claim code'), body: `${p.s.product.name}, số ${p.serial}`, href: `/xuong/${p.slug}/khach-hoi?muc=ma` });
  return { ok: L('Đã gửi cho xưởng. Khi xưởng đồng ý, món đồ tự vào tủ đồ của bạn.', 'Sent to the workshop. Once they agree, the piece joins your collection.') };
});
export const decideClaim = act(async (fd) => {
  const { workshop: w, user } = await actWorkshop(fd), id = mustId(fd), yes = fd.get('go') === 'yes';
  const note = str(fd, 'answer', 'lý do', { max: 300, required: !yes });
  await db.transaction(async (tx) => {
    const [r] = await tx.update(claimRequests).set({ status: yes ? 'approved' : 'rejected', answer: note, decidedAt: new Date() }).where(and(eq(claimRequests.id, id), eq(claimRequests.workshopId, w.id), eq(claimRequests.status, 'open'))).returning();
    if (!r) throw new Oops(L('Yêu cầu này đã được xử lý.', 'This request was already handled.'));
    const [p] = await tx.select().from(passports).where(eq(passports.id, r.passportId)).for('update');
    if (yes) {
      if (p.ownerId) throw new Oops(L('Món đồ này vừa có chủ khác.', 'Someone else just registered this piece.'));
      await tx.update(passports).set({ ownerId: r.userId, claimedAt: new Date() }).where(eq(passports.id, p.id));
      await addEvent(tx, p, 'claimed', 'Xưởng xác nhận, không dùng mã', user.id);
      await settle(tx, p.id, r.userId, p.code);
    }
    await notify([r.userId], { title: yes ? L(`${p.snapshot.product.name} đã đứng tên bạn`, `${p.snapshot.product.nameEn || p.snapshot.product.name} is now in your name`) : L('Xưởng chưa xác nhận được', 'The workshop could not confirm'), body: note, href: `/p/${p.code}` }, tx);
  });
  return { ok: yes ? L('Đã xác nhận chủ sở hữu.', 'Owner confirmed.') : L('Đã từ chối và báo cho họ.', 'Declined, and they have been told.') };
});

/** Chạm thử: tạo một lần chạm giống hệt chip thật, để ai cũng thấy tem NFC chạy ra sao. */
export const tryTap = act(async () => {
  await guard(`tap:${await clientIp()}`, 40, 3600);
  const [t] = await db.select({ uid: nfcTags.uid, counter: nfcTags.counter }).from(nfcTags).innerJoin(workshops, eq(workshops.id, nfcTags.workshopId)).where(and(eq(nfcTags.virtual, true), eq(workshops.demo, true), eq(nfcTags.disabled, false), sql`${nfcTags.passportId} is not null`)).orderBy(nfcTags.createdAt).limit(1);
  if (!t) throw new Oops(L('Chưa có tem để chạm thử.', 'There is no tag to try right now.'));
  const { e, m } = simulateTap(await nfcMaster(), t.uid, Math.max(t.counter + 1, Math.floor((Date.now() - Date.UTC(2026, 11, 1)) / 1000)));
  return { data: { path: `/t?e=${e}&m=${m}` } };
}, { guest: true });
