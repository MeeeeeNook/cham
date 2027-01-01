import 'server-only';
import { createHmac, randomInt } from 'node:crypto';
import { and, eq, gt, isNotNull, isNull, lt, ne, or, sql } from 'drizzle-orm';
import { db, members, nfcTags, nfcWriters, passports, products, users, workshops } from '@/db';
import { log } from './audit';
import { checkMac, decryptPicc, tagKeys } from './nfc';
import { planOf, siteUrl } from './passport';
import { inStock } from './stock';
import { attachTag, cleanUid } from './tag';
import { nfcMaster } from './tap';
import { Oops, sha, token } from './util';

const ABC = '23456789ABCDEFGHJKMNPQRSTUVWXYZ', PAIR_MIN = 10, HOURS = 24;
const clean = (s: unknown) => String(s ?? '').toUpperCase().replace(/[^0-9A-Z]/g, '');

/** Mã ghép 8 ký tự, dùng một lần, sống 10 phút. Cơ sở dữ liệu chỉ giữ bản băm. */
export async function newPairCode(adminId: string, workshopId: string | null = null) {
  const code = Array.from({ length: 8 }, () => ABC[randomInt(ABC.length)]).join('');
  await db.delete(nfcWriters).where(lt(nfcWriters.expiresAt, new Date()));
  await db.insert(nfcWriters).values({ adminId, workshopId, code: sha(`ghep:${code}`), expiresAt: new Date(Date.now() + PAIR_MIN * 6e4) });
  return `${code.slice(0, 4)}-${code.slice(4)}`;
}
export async function pair(code: unknown, device: unknown) {
  const t = token(), expiresAt = new Date(Date.now() + HOURS * 36e5);
  // Đổi mã lấy khóa phiên trong một câu lệnh, nên hai máy cùng nhập một mã thì chỉ một máy được.
  const [w] = await db.update(nfcWriters).set({ code: null, token: sha(t), device: String(device ?? '').slice(0, 60) || 'Android', expiresAt }).where(and(eq(nfcWriters.code, sha(`ghep:${clean(code)}`)), gt(nfcWriters.expiresAt, new Date()))).returning();
  if (!w) throw new Oops('Mã ghép chưa đúng hoặc đã hết hạn. Tạo mã mới trên trang Chip NFC.');
  if (!w.workshopId) await log(w.adminId, 'Ghép máy ghi chip', w.device, { href: '/quan-tri/nfc' });
  return { token: t, expiresAt: expiresAt.toISOString() };
}
export type Writer = typeof nfcWriters.$inferSelect;
/**
 * Khóa phiên của app chỉ dùng cho việc ghi chip.
 * Quản trị cấp chip cho mọi xưởng. Người của xưởng chỉ ghi cho xưởng mình, và mất quyền ngay khi rời xưởng hay xưởng bị khóa.
 */
export async function writerOf(req: Request): Promise<Writer | null> {
  const t = /^Bearer ([\w-]{40,60})$/.exec(req.headers.get('authorization') ?? '')?.[1];
  if (!t) return null;
  const [r] = await db.select({ w: nfcWriters, role: users.role, shop: workshops.status, member: members.userId }).from(nfcWriters).innerJoin(users, eq(users.id, nfcWriters.adminId))
    .leftJoin(workshops, eq(workshops.id, nfcWriters.workshopId)).leftJoin(members, and(eq(members.workshopId, nfcWriters.workshopId), eq(members.userId, nfcWriters.adminId)))
    .where(and(eq(nfcWriters.token, sha(t)), isNotNull(nfcWriters.token), gt(nfcWriters.expiresAt, new Date()), eq(users.locked, false)));
  if (!r) return null;
  if (!r.w.workshopId) return r.role === 'admin' ? r.w : null;
  return r.member && r.shop === 'approved' ? r.w : null;
}
export const chipUrl = (base: string) => `${base}/t?e=${'0'.repeat(32)}&m=${'0'.repeat(16)}`;
const chipUid = (v: unknown) => { const u = cleanUid(String(v ?? '')); if (!/^04[0-9A-F]{12}$/.test(u)) throw new Oops('Số chip chưa đúng. Đây có phải chip NXP không?'); return u; };

export async function info(w: Writer, only: unknown = '') {
  const site = await siteUrl();
  if (!w.workshopId) return { site, workshops: await db.select({ id: workshops.id, name: workshops.name }).from(workshops).where(eq(workshops.status, 'approved')).orderBy(workshops.name) };
  // Người của xưởng: trả về những món còn trong kho mà chưa có thẻ, theo thứ tự số. Mở từ trang một món thì có cả món đó, để ghi lại được.
  const [shop] = await db.select({ name: workshops.name }).from(workshops).where(eq(workshops.id, w.workshopId));
  const rows = await db.select({ id: products.id, name: products.name, code: passports.code, serial: passports.serial }).from(passports).innerJoin(products, eq(products.id, passports.productId)).leftJoin(nfcTags, eq(nfcTags.passportId, passports.id))
    .where(and(eq(passports.workshopId, w.workshopId), isNull(nfcTags.id), or(and(inStock, isNull(passports.plainAt)), and(eq(passports.status, 'active'), eq(passports.code, clean(only).slice(0, 10)))))).orderBy(products.name, passports.serial).limit(3000);
  const g = new Map<string, { id: string; name: string; items: { code: string; serial: number }[] }>();
  for (const r of rows) { const x = g.get(r.id) ?? { id: r.id, name: r.name, items: [] }; x.items.push({ code: r.code, serial: r.serial }); g.set(r.id, x); }
  return { site, shop: shop?.name ?? '', nfc: (await planOf(w.workshopId)).nfc, products: [...g.values()] };
}
/** Món đồ mà chip sắp gắn vào. */
async function pieceOf(w: Writer, code: unknown) {
  const p = await db.query.passports.findFirst({ where: and(eq(passports.workshopId, w.workshopId!), eq(passports.code, clean(code).slice(0, 10))), with: { tag: { columns: { uid: true } }, product: { columns: { name: true } } } });
  if (!p) throw new Oops('Không tìm thấy món này trong xưởng. Mở lại trang rồi ghi tiếp.');
  if (p.status !== 'active') throw new Oops('Hộ chiếu của món này đã bị thu hồi nên không gắn chip được.');
  return p;
}
export async function openChip(w: Writer, body: { uid?: unknown; workshop?: unknown; passport?: unknown }) {
  const uid = chipUid(body.uid), workshopId = w.workshopId ?? String(body.workshop ?? '');
  if (!/^[0-9a-f-]{36}$/.test(workshopId)) throw new Oops('Chọn xưởng trước khi ghi.');
  const [ws] = await db.select({ id: workshops.id, name: workshops.name }).from(workshops).where(eq(workshops.id, workshopId));
  if (!ws) throw new Oops('Không tìm thấy xưởng này. Mở lại app để tải danh sách mới.');
  if (w.workshopId && !(await planOf(w.workshopId)).nfc) throw new Oops('Chip chống giả 424 có trong gói Pro và Export. Gói của xưởng dùng được thẻ thường như NTAG213.');
  const piece = w.workshopId ? await pieceOf(w, body.passport) : null;
  if (piece?.tag && piece.tag.uid !== uid) throw new Oops(`${piece.product.name} số ${piece.serial} đã có chip khác rồi.`);
  const [made] = await db.insert(nfcTags).values({ uid, workshopId }).onConflictDoNothing().returning({ id: nfcTags.id });
  if (made && !w.workshopId) await log(w.adminId, 'Thêm chip từ app', uid, { href: '/quan-tri/nfc', detail: ws.name });
  const tag = (await db.query.nfcTags.findFirst({ where: eq(nfcTags.uid, uid), with: { workshop: { columns: { name: true } }, passport: { columns: { id: true, serial: true }, with: { product: { columns: { name: true } } } } } }))!;
  if (tag.disabled) throw new Oops(w.workshopId ? 'Chip này đang bị CHẠM khóa. Dùng chip khác.' : 'Chip này đang bị khóa trên web. Mở khóa ở trang Chip NFC rồi ghi lại.');
  if (tag.workshopId && tag.workshopId !== workshopId) throw new Oops(w.workshopId ? 'Chip này là của xưởng khác. Dùng chip mới.' : `Chip này đã cấp cho ${tag.workshop?.name ?? 'xưởng khác'}. Chọn đúng xưởng đó rồi chạm lại.`);
  if (piece && tag.passport && tag.passport.id !== piece.id) throw new Oops(`Chip này đã gắn cho ${tag.passport.product.name} số ${tag.passport.serial}. Dùng chip mới.`);
  if (!tag.workshopId) await db.update(nfcTags).set({ workshopId }).where(eq(nfcTags.id, tag.id));
  const k = tagKeys(await nfcMaster(), uid), hex = (b: Buffer) => b.toString('hex').toUpperCase();
  return { uid, url: chipUrl(await siteUrl()), written: !!tag.writtenAt, keys: { app: hex(k.app), meta: hex(k.meta), file: hex(k.file) } };
}
/** App đọc lại đường dẫn chip vừa sinh ra và nhờ máy chủ kiểm tra, trước khi khóa hẳn chip. */
export async function checkChip(body: { uid?: unknown; e?: unknown; m?: unknown }) {
  const uid = chipUid(body.uid), master = await nfcMaster(), p = decryptPicc(tagKeys(master, '').meta, String(body.e ?? ''));
  if (!p || p.uid.toString('hex').toUpperCase() !== uid || !checkMac(tagKeys(master, uid).file, p.uid, p.counter, String(body.m ?? ''))) throw new Oops('Máy chủ kiểm tra chữ ký của chip chưa khớp. Chip chưa bị khóa, chạm lại để ghi lại.');
  await db.update(nfcTags).set({ counter: sql`greatest(${nfcTags.counter}, ${p.counter})` }).where(eq(nfcTags.uid, uid));
  return { counter: p.counter };
}
export async function doneChip(w: Writer, body: { uid?: unknown; passport?: unknown }) {
  const uid = chipUid(body.uid), [t] = await db.update(nfcTags).set({ writtenAt: new Date(), writtenUrl: await siteUrl() }).where(and(eq(nfcTags.uid, uid), w.workshopId ? eq(nfcTags.workshopId, w.workshopId) : undefined)).returning({ passportId: nfcTags.passportId });
  if (!t) throw new Oops('Chip này chưa có trên web. Chạm lại từ đầu.');
  if (!w.workshopId) { await log(w.adminId, 'Ghi xong chip', uid, { href: '/quan-tri/nfc', detail: w.device }); return {}; }
  const p = await pieceOf(w, body.passport);
  await db.update(passports).set({ plainUid: '', plainAt: null }).where(eq(passports.id, p.id));
  if (t.passportId !== p.id) await db.transaction((tx) => attachTag(tx, { uid, passport: p, workshopId: w.workshopId!, userId: w.adminId }));
  return {};
}
/** Thẻ thường: chỉ cần đường dẫn của món và mật khẩu chống ghi đè. Mật khẩu tính từ số thẻ nên không phải cất ở đâu. */
const plainUid = (v: unknown) => { const u = clean(v); if (!/^[0-9A-F]{8,20}$/.test(u)) throw new Oops('Số thẻ chưa đúng. Áp lại thẻ.'); return u; };
export async function openPlain(w: Writer, body: { uid?: unknown; passport?: unknown }) {
  const uid = plainUid(body.uid);
  if (!w.workshopId) throw new Oops('Thẻ thường gắn với từng món nên phải ghi trong khu của xưởng.');
  const p = await pieceOf(w, body.passport);
  if (p.tag) throw new Oops(`${p.product.name} số ${p.serial} đã có chip chống giả rồi.`);
  const [other] = await db.select({ id: passports.id, workshopId: passports.workshopId }).from(passports).where(and(eq(passports.plainUid, uid), ne(passports.workshopId, w.workshopId))).limit(1);
  // Thẻ của món khác trong cùng xưởng thì cứ ghi đè: app đã hỏi lại người ghi rồi.
  if (other) throw new Oops('Thẻ này đang gắn cho món của xưởng khác. Dùng thẻ khác.');
  const k = createHmac('sha256', await nfcMaster()).update(`cham:the-thuong:${uid}`).digest('hex').toUpperCase();
  return { url: `${await siteUrl()}/p/${p.code}?c=1`, pwd: k.slice(0, 8), pack: k.slice(8, 12) };
}
export async function donePlain(w: Writer, body: { uid?: unknown; passport?: unknown }) {
  const uid = plainUid(body.uid);
  await openPlain(w, body); // kiểm lại lần nữa: trong lúc ghi có thể máy khác vừa gắn món này
  const p = await pieceOf(w, body.passport);
  await db.transaction(async (tx) => {
    await tx.update(passports).set({ plainUid: '', plainAt: null }).where(and(eq(passports.workshopId, w.workshopId!), eq(passports.plainUid, uid), ne(passports.id, p.id)));
    await tx.update(passports).set({ plainUid: uid, plainAt: new Date() }).where(eq(passports.id, p.id));
  });
  return {};
}
export const dropWriterBy = async (id: string) => { await db.delete(nfcWriters).where(eq(nfcWriters.id, id)); };
