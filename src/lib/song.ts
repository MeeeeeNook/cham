import 'server-only';
import { randomBytes, randomUUID } from 'node:crypto';
import { readFile } from 'node:fs/promises';
import { join } from 'node:path';
import { and, asc, eq, inArray, sql } from 'drizzle-orm';
import { artisans, batches, claimRequests, comments, db, favorites, follows, images, inquiries, members, passportEvents, passports, posts, productImages, products, reactions, scans, settings, subscriptions, transfers, users, villages, workshops, type Tx } from '@/db';
import { PLANS } from './format';
import { mediaPut } from './media';
import { ASKS, BULK, MORE, MORE_POSTS, PEOPLE, VISITS } from './more-shops';
import { eventHash, issueBatch, planOf } from './passport';
import { busy, chunk, DAY, dayStart, DOT, mix, moment, one, pool, rnd, scanOf, VN, type Row } from './nhip';
import { hashPassword } from './password';
import { PHOTOS } from './real-photos';
import type { RProduct } from './real-shops';
import { code, sha, slugify } from './util';

async function photo(name: string, ownerId: string) {
  const credit = PHOTOS[name], id = randomUUID();
  if (!credit) throw new Error('Ảnh chưa ghi nguồn: ' + name);
  const bytes = await readFile(join(process.cwd(), 'public', 'that', name));
  await db.insert(images).values({ id, ownerId, mime: 'image/jpeg', bytes: (await mediaPut(id, bytes, 'image/jpeg')) ? null : bytes, size: bytes.length, credit });
  return id;
}
const text = (p: RProduct) => ({
  slug: p.slug, name: p.name[0], nameEn: p.name[1], summary: p.summary[0], summaryEn: p.summary[1], story: p.story[0], storyEn: p.story[1], origin: p.origin[0], originEn: p.origin[1], pattern: p.pattern[0], patternEn: p.pattern[1], source: p.source[0], sourceEn: p.source[1],
  materials: p.materials[0], materialsEn: p.materials[1], technique: p.technique[0], techniqueEn: p.technique[1], dimensions: p.dimensions[0], dimensionsEn: p.dimensions[1], weight: p.weight, usage: p.usage[0], usageEn: p.usage[1], care: p.care[0], careEn: p.care[1], makingDays: p.days, ocop: null,
  steps: p.steps.map(([t, x]) => ({ title: t[0], detail: x[0] })), stepsEn: p.steps.map(([t, x]) => ({ title: t[1], detail: x[1] })),
});
const ymd = (t: number) => new Date(t + VN).toISOString().slice(0, 10);
async function batch(tx: Tx, workshopId: string, productId: string, userId: string, quantity: number, note: string, at: number) {
  const b = await issueBatch({ workshopId, productId, quantity, madeOn: ymd(at - 3 * DAY), note, userId, at: new Date(at), tx });
  await tx.update(batches).set({ createdAt: new Date(at) }).where(eq(batches.id, b.id));
}

/**
 * Dữ liệu mẫu để trình bày sản phẩm: xưởng, khách và lượt quét đều hư cấu, không tính vào số người dùng thật.
 * Dòng nào thuộc đợt này có cột `nap` ở users, workshops, posts. Chỉ thêm, không sửa dữ liệu đã có.
 */
export async function seedSong() {
  const now = Date.now();
  const passwordHash = await hashPassword(randomBytes(24).toString('hex'));
  const mail = (n: string) => `${slugify(n)}@cham.test`;
  const add = PEOPLE.map(([name, province], i) => ({ name, email: mail(name), province, passwordHash, nap: DOT, createdAt: new Date(moment(now - (2 + ((i * 37) % 56)) * DAY)) }));
  await db.insert(users).values([...add, ...MORE.map((s) => ({ name: s.owner, email: mail(s.owner), passwordHash, nap: DOT, createdAt: new Date(now - (s.ago + 1) * DAY) }))]).onConflictDoNothing();
  const all = await db.select({ id: users.id, name: users.name, email: users.email, at: users.createdAt }).from(users).where(eq(users.nap, DOT));
  const by = new Map(all.map((u) => [u.email!, u])), people = PEOPLE.map(([n, , city]) => ({ ...by.get(mail(n))!, city }));
  const [guest] = await db.select({ id: users.id }).from(users).where(eq(users.guest, true)).limit(1);
  const [old] = await db.select({ at: workshops.createdAt }).from(workshops).where(eq(workshops.demo, true)).orderBy(asc(workshops.createdAt)).limit(1);
  const vs = new Map((await db.select().from(villages)).map((v) => [v.slug, v]));

  // Mỗi xưởng một giao dịch: lỡ dở dang thì lần sau làm tiếp từ xưởng còn thiếu.
  for (const [i, s] of MORE.entries()) {
    if ((await db.select({ id: workshops.id }).from(workshops).where(eq(workshops.slug, s.slug))).length) continue;
    const v = vs.get(s.village), owner = by.get(mail(s.owner))!, items = [...s.products, ...(s.waiting ? [s.waiting] : [])];
    if (!v) continue;
    const names = [...new Set([s.cover, ...s.gallery, ...items.flatMap((p) => p.pics)])], pic = new Map<string, string>();
    for (const n of names) pic.set(n, await photo(n, owner.id));
    // Tài khoản xem thử mở xưởng cũ nhất, nên xưởng mới luôn ra đời sau xưởng đầu tiên.
    const born = Math.max(now - s.ago * DAY, (old ? +old.at : 0) + (i + 1) * 0.7 * DAY);
    await db.transaction(async (tx) => {
      const [w] = await tx.insert(workshops).values({
        slug: s.slug, name: s.name, ownerId: owner.id, villageId: v.id, craft: s.craft, address: s.address, province: v.province, phone: '0900000000', founded: s.founded, coverId: pic.get(s.cover), gallery: s.gallery.map((n) => pic.get(n)!),
        tagline: s.tagline[0], taglineEn: s.tagline[1], about: s.about[0], aboutEn: s.about[1], heritage: s.heritage[0], heritageEn: s.heritage[1], hours: s.hours[0], hoursEn: s.hours[1], visits: true, visitNote: s.visit[0], visitNoteEn: s.visit[1],
        timeline: s.miles.map(([year, vi, en]) => ({ year, vi, en })), status: 'approved', nap: DOT, createdAt: new Date(born),
      }).returning();
      await tx.insert(members).values([{ workshopId: w.id, userId: owner.id, role: 'owner' as const }, ...(guest ? [{ workshopId: w.id, userId: guest.id, role: 'staff' as const }] : [])]);
      await tx.insert(subscriptions).values({ workshopId: w.id, plan: s.plan, amount: PLANS[s.plan].price, ref: 'CHAM' + code(6), status: 'active', startsAt: new Date(born + DAY), endsAt: new Date(born + 366 * DAY), createdAt: new Date(born + DAY) });
      const [a] = await tx.insert(artisans).values({ workshopId: w.id, name: s.artisan.name, title: s.artisan.title[0], titleEn: s.artisan.title[1], bio: s.artisan.bio[0], bioEn: s.artisan.bio[1], createdAt: new Date(born) }).returning();
      for (const [k, p] of items.entries()) {
        const wait = p === s.waiting, up = wait ? now - 20 * 36e5 : born + (2 + k * 3) * DAY;
        const [r] = await tx.insert(products).values({ ...text(p), workshopId: w.id, artisanId: a.id, craft: s.craft, status: wait ? 'pending' : 'active', submittedAt: new Date(up), publishedAt: wait ? null : new Date(up + 5 * 36e5), createdAt: new Date(up - DAY), updatedAt: new Date(up) }).returning();
        await tx.insert(productImages).values(p.pics.map((n, position) => ({ productId: r.id, imageId: pic.get(n)!, position })));
        if (wait) continue;
        const first = up + 1.5 * DAY, gap = now - 5 * DAY - first;
        for (const [j, note] of ['Lô đầu', 'Lô thứ hai', 'Lô thứ ba'].entries()) if (gap > 0 || !j) await batch(tx, w.id, r.id, owner.id, 10 + rnd(12), note, moment(first + (Math.max(0, gap) * j) / 2));
        if (p.qa) {
          const u = one(people), at = moment(now - (4 + rnd(25)) * DAY);
          await tx.insert(inquiries).values({ workshopId: w.id, productId: r.id, userId: u.id, kind: 'question', name: u.name, contact: u.email!, message: p.qa[0], reply: p.qa[1], shown: true, status: 'answered', createdAt: new Date(at), answeredAt: new Date(at + (2 + rnd(20)) * 36e5) });
        }
      }
    });
    console.log('[dữ liệu mẫu] ' + s.name);
  }

  const fresh = await db.select({ id: workshops.id, slug: workshops.slug, ownerId: workshops.ownerId }).from(workshops).where(eq(workshops.nap, DOT));
  const before = await db.select({ id: workshops.id, ownerId: workshops.ownerId }).from(workshops).where(and(eq(workshops.demo, true), eq(workshops.status, 'approved'))).orderBy(asc(workshops.createdAt));
  await db.transaction(async (tx) => {
    // Xưởng dựng từ trước được cấp thêm hai lô nhỏ, để lượt quét mới không đụng vào hộ chiếu cũ.
    for (const w of before) {
      const ps = await tx.select({ id: products.id }).from(products).where(and(eq(products.workshopId, w.id), eq(products.status, 'active'), sql`exists (select 1 from ${productImages} where ${productImages.productId} = ${products.id})`)).orderBy(asc(products.createdAt)).limit(2);
      if (!ps.length || (await planOf(w.id, tx)).left < 60) continue;
      for (const [k, p] of ps.entries()) await batch(tx, w.id, p.id, w.ownerId, 14 + rnd(6), 'Lô bổ sung', moment(now - (32 - k * 9) * DAY));
    }
    const pp = await pool(tx), pull = new Map(fresh.map((w) => [w.id, MORE.find((m) => m.slug === w.slug)?.pull ?? 3]));

    // Người đứng tên món đồ và vài lần sang tên.
    const free = mix(pp.filter((p) => +p.createdAt < now - 3 * DAY)).slice(0, 112), claims = free.map((p) => {
      const u = one(people), from = Math.max(+p.createdAt + DAY, +u.at + 36e5);
      return { p, u, at: Math.min(moment(from + Math.random() * Math.max(0, now - DAY - from)), now - 36e5) };
    }).filter((c) => c.at > +c.p.createdAt && c.at > +c.u.at);
    const moves = claims.filter((c) => c.at < now - 6 * DAY).slice(0, 9).map((c, i) => ({ ...c, to: one(people.filter((x) => x.id !== c.u.id && +x.at < now - 2 * DAY)), sale: i % 3 === 2, when: Math.min(moment(c.at + (0.3 + Math.random() * 0.6) * (now - DAY - c.at)), now - 36e5) })).filter((m) => m.when > m.at);
    const last = new Map(claims.map((c) => [c.p.id, { o: c.u.id, a: c.at }]));
    for (const m of moves) last.set(m.p.id, { o: m.to.id, a: m.when });
    const h0 = (p: Row) => eventHash(p.snapshotHash, 'issued', p.snapshot.workshop.name, p.createdAt), h1 = (c: { p: Row; at: number }) => eventHash(h0(c.p), 'claimed', '', new Date(c.at));
    await tx.insert(passportEvents).values(claims.map((c) => ({ passportId: c.p.id, type: 'claimed' as const, detail: '', actorId: c.u.id, prevHash: h0(c.p), hash: h1(c), at: new Date(c.at) })));
    if (moves.length) {
      const say = (m: { sale: boolean }) => (m.sale ? 'Bán lại' : 'Tặng');
      await tx.insert(passportEvents).values(moves.map((m) => ({ passportId: m.p.id, type: 'transferred' as const, detail: say(m), actorId: m.to.id, prevHash: h1(m), hash: eventHash(h1(m), 'transferred', say(m), new Date(m.when)), at: new Date(m.when) })));
      await tx.insert(transfers).values(moves.map((m) => ({ id: sha(randomBytes(24).toString('hex')), passportId: m.p.id, fromUser: m.u.id, kind: m.sale ? 'sale' as const : 'gift' as const, message: m.sale ? '' : one(['Chúc mừng nhà mới', 'Quà sinh nhật', '']), expiresAt: new Date(m.when + 7 * DAY), usedAt: new Date(m.when) })));
    }
    await tx.execute(sql`update ${passports} set owner_id = v.o::uuid, claimed_at = v.a::timestamptz from (values ${sql.join([...last].map(([id, x]) => sql`(${id}, ${x.o}, ${new Date(x.a).toISOString()})`), sql`, `)}) as v(id, o, a) where ${passports.id} = v.id::uuid`);

    // Lượt quét tăng dần theo ngày, cuối tuần đông hơn.
    const out: (typeof scans.$inferInsert)[] = [], cityOf = new Map(claims.map((c) => [c.p.id, c.u]));
    for (let d = 58; d >= 0; d--) {
      const t = now - d * DAY, ready = pp.filter((p) => +p.createdAt < dayStart(t)), bag = ready.flatMap((p) => Array<Row>((pull.get(p.workshopId) ?? 4) * (last.has(p.id) ? 3 : 1)).fill(p));
      if (bag.length) for (let k = Math.round((7 + (58 - d) * 0.5) * busy(t) * Math.min(1, ready.length / 200)); k > 0; k--) out.push(...scanOf(one(bag), moment(t), now, cityOf));
    }
    for (const c of claims) out.push(...scanOf(c.p, c.at - 6e4 * (1 + rnd(8)), now, cityOf)); // nhận món đồ thì vừa quét xong
    for (const part of chunk(out)) await tx.insert(scans).values(part);

    // Hỏi đáp, xin đến thăm, hỏi số lượng lớn.
    const shops = mix([...fresh, ...before]), ask: (typeof inquiries.$inferInsert)[] = [];
    const goods = await tx.select({ id: products.id, workshopId: products.workshopId }).from(products).where(and(eq(products.status, 'active'), inArray(products.workshopId, shops.map((w) => w.id))));
    const vn = people.slice(0, 40), abroad = people.slice(40);
    for (const [k, [q, a]] of [...ASKS, ...ASKS.slice(0, 6)].entries()) {
      const g = one(goods), u = one(/^[\x00-\x7f]+$/.test(q) ? abroad : vn), at = moment(now - (3 + ((k * 7) % 34)) * DAY);
      ask.push({ workshopId: g.workshopId, productId: g.id, userId: u.id, kind: 'question', name: u.name, contact: u.email!, message: q, reply: a, shown: k < ASKS.length, status: 'answered', createdAt: new Date(at), answeredAt: new Date(at + (1 + rnd(26)) * 36e5) });
    }
    for (const [k, w] of [...before.slice(0, 3), ...shops.slice(0, 4)].entries()) {
      const [name, n, message] = VISITS[k % VISITS.length], u = one(name === 'Emma Larsen' ? abroad.slice(0, 1) : vn), at = Math.min(moment(now - (k % 5) * DAY), now - 2 * 36e5);
      ask.push({ workshopId: w.id, userId: u.id, kind: 'visit', name, contact: u.email!, message, people: n, visitOn: ymd(now + (6 + k * 2) * DAY), createdAt: new Date(at) });
    }
    for (const [k, w] of [...before.slice(0, 1), ...shops.slice(4, 7)].entries()) {
      const [name, message] = BULK[k % BULK.length], u = one(name === 'Daniel Hughes' ? abroad.slice(5) : vn);
      ask.push({ workshopId: w.id, userId: u.id, kind: 'wholesale', name, contact: u.email!, message, createdAt: new Date(Math.min(moment(now - (1 + k) * DAY), now - 36e5)) });
    }
    for (const w of [...before.slice(0, 2), ...fresh.slice(0, 3)]) {
      const g = goods.find((x) => x.workshopId === w.id), u = one(vn);
      if (g) ask.push({ workshopId: w.id, productId: g.id, userId: u.id, kind: 'question', name: u.name, contact: u.email!, message: one(['Món này gửi đi Đà Lạt thì đóng gói thế nào ạ?', 'Mình muốn xem thêm ảnh mặt sau, xưởng chụp giúp được không?', 'Đặt hôm nay thì khoảng ngày nào xong ạ?']), createdAt: new Date(now - (3 + rnd(18)) * 36e5) });
    }
    await tx.insert(inquiries).values(ask);

    // Xin lại mã sở hữu: hai yêu cầu còn mở, một đã từ chối.
    const spare = mix(pp.filter((p) => !last.has(p.id) && +p.createdAt < now - 8 * DAY)), first = spare.find((p) => p.workshopId === before[0]?.id) ?? spare[0], rest = spare.filter((p) => p !== first);
    if (rest.length > 1) await tx.insert(claimRequests).values([first, rest[0], rest[1]].map((p, k) => ({ passportId: p.id, workshopId: p.workshopId, userId: one(vn).id, note: ['Mình lỡ vứt tờ giấy có mã khi dọn hộp, món đồ vẫn đang ở nhà.', 'Tờ mã bị ướt nên không đọc được hai ký tự cuối.', 'Mình mua lại của người khác, họ không đưa mã.'][k], status: k === 2 ? 'rejected' as const : 'open' as const, answer: k === 2 ? 'Bạn nhờ người bán chuyển tên trên CHẠM giúp, vì món này xưởng chưa bán cho bạn.' : '', createdAt: new Date(now - (k * 3 + 1) * DAY), decidedAt: k === 2 ? new Date(now - 5 * DAY) : null })));

    // Theo dõi xưởng, lưu món.
    await tx.insert(follows).values(people.flatMap((u) => mix(shops).slice(0, 1 + rnd(4)).map((w) => ({ userId: u.id, workshopId: w.id, createdAt: new Date(+u.at + Math.random() * (now - +u.at)) })))).onConflictDoNothing();
    await tx.insert(favorites).values(people.flatMap((u) => mix(goods).slice(0, 1 + rnd(5)).map((g) => ({ userId: u.id, productId: g.id, createdAt: new Date(+u.at + Math.random() * (now - +u.at)) })))).onConflictDoNothing();
  });

  // Bài của xưởng mới và hai câu hỏi ở mục cộng đồng.
  const shopOf = new Map(fresh.map((w) => [w.slug, w])), ofVillage = new Map(MORE.map((m) => [m.village, shopOf.get(m.slug)]));
  for (const p of MORE_POSTS) {
    if ((await db.select({ id: posts.id }).from(posts).where(eq(posts.slug, p.slug))).length) continue;
    const w = p.shop ? shopOf.get(p.shop) : undefined, author = w ? w.ownerId : people[p.by ?? 0].id, coverId = await photo(p.cover, author), at = moment(now - p.ago * DAY), seller = (w ?? (p.village ? ofVillage.get(p.village) : undefined))?.ownerId;
    await db.transaction(async (tx) => {
      const [r] = await tx.insert(posts).values({ slug: p.slug, kind: p.kind, craft: p.craft, workshopId: w?.id ?? null, authorId: author, villageId: (p.village && vs.get(p.village)?.id) || null, title: p.title[0], titleEn: p.title[1], excerpt: p.excerpt[0], excerptEn: p.excerpt[1], body: p.body[0], bodyEn: p.body[1], coverId, tags: p.tags, status: 'published', views: p.views, nap: DOT, publishedAt: new Date(at), createdAt: new Date(at), updatedAt: new Date(at) }).returning();
      const step = Math.min(DAY, (now - at) / (p.talk.length + 2));
      await tx.insert(comments).values(p.talk.flatMap(([who, body], i) => { const userId = who === 'xuong' ? seller : people[who].id; return userId ? [{ postId: r.id, userId, body, createdAt: new Date(at + (i + 0.4 + Math.random() * 0.5) * step) }] : []; }));
      await tx.insert(reactions).values(mix(people).slice(0, Math.min(people.length, 4 + Math.round(p.views / 11))).map((u, i) => ({ postId: r.id, userId: u.id, kind: i % 4 === 3 ? 'save' as const : 'like' as const, createdAt: new Date(at + Math.random() * (now - at)) })));
    });
  }
  await db.insert(settings).values({ key: 'nhip', value: new Date(now).toISOString() }).onConflictDoNothing();
}
