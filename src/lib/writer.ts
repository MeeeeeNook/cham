import 'server-only';
import { randomInt } from 'node:crypto';
import { and, eq, gt, isNotNull, lt, sql } from 'drizzle-orm';
import { db, nfcTags, nfcWriters, users, workshops } from '@/db';
import { log } from './audit';
import { checkMac, decryptPicc, tagKeys } from './nfc';
import { siteUrl } from './passport';
import { cleanUid } from './tag';
import { nfcMaster } from './tap';
import { Oops, sha, token } from './util';

const ABC = '23456789ABCDEFGHJKMNPQRSTUVWXYZ', PAIR_MIN = 10, HOURS = 24;
const clean = (s: unknown) => String(s ?? '').toUpperCase().replace(/[^0-9A-Z]/g, '');

/** Mã ghép 8 ký tự, dùng một lần, sống 10 phút. Cơ sở dữ liệu chỉ giữ bản băm. */
export async function newPairCode(adminId: string) {
  const code = Array.from({ length: 8 }, () => ABC[randomInt(ABC.length)]).join('');
  await db.delete(nfcWriters).where(lt(nfcWriters.expiresAt, new Date()));
  await db.insert(nfcWriters).values({ adminId, code: sha(`ghep:${code}`), expiresAt: new Date(Date.now() + PAIR_MIN * 6e4) });
  return `${code.slice(0, 4)}-${code.slice(4)}`;
}
export async function pair(code: unknown, device: unknown) {
  const t = token(), expiresAt = new Date(Date.now() + HOURS * 36e5);
  // Đổi mã lấy khóa phiên trong một câu lệnh, nên hai máy cùng nhập một mã thì chỉ một máy được.
  const [w] = await db.update(nfcWriters).set({ code: null, token: sha(t), device: String(device ?? '').slice(0, 60) || 'Android', expiresAt }).where(and(eq(nfcWriters.code, sha(`ghep:${clean(code)}`)), gt(nfcWriters.expiresAt, new Date()))).returning();
  if (!w) throw new Oops('Mã ghép chưa đúng hoặc đã hết hạn. Tạo mã mới trên trang Chip NFC.');
  await log(w.adminId, 'Ghép máy ghi chip', w.device, { href: '/quan-tri/nfc' });
  return { token: t, expiresAt: expiresAt.toISOString() };
}
/** Khóa phiên của app chỉ dùng cho việc ghi chip. Người tạo mã mất quyền quản trị thì máy cũng mất quyền. */
export async function writerOf(req: Request) {
  const t = /^Bearer ([\w-]{40,60})$/.exec(req.headers.get('authorization') ?? '')?.[1];
  if (!t) return null;
  const [r] = await db.select({ w: nfcWriters }).from(nfcWriters).innerJoin(users, eq(users.id, nfcWriters.adminId))
    .where(and(eq(nfcWriters.token, sha(t)), isNotNull(nfcWriters.token), gt(nfcWriters.expiresAt, new Date()), eq(users.role, 'admin'), eq(users.locked, false)));
  return r?.w ?? null;
}
export const chipUrl = (base: string) => `${base}/t?e=${'0'.repeat(32)}&m=${'0'.repeat(16)}`;
const chipUid = (v: unknown) => { const u = cleanUid(String(v ?? '')); if (!/^04[0-9A-F]{12}$/.test(u)) throw new Oops('Số chip chưa đúng. Đây có phải chip NXP không?'); return u; };

export async function info() {
  const ws = await db.select({ id: workshops.id, name: workshops.name }).from(workshops).where(eq(workshops.status, 'approved')).orderBy(workshops.name);
  return { site: await siteUrl(), workshops: ws };
}
export async function openChip(w: { adminId: string }, body: { uid?: unknown; workshop?: unknown }) {
  const uid = chipUid(body.uid), workshopId = String(body.workshop ?? '');
  if (!/^[0-9a-f-]{36}$/.test(workshopId)) throw new Oops('Chọn xưởng trước khi ghi.');
  const [ws] = await db.select({ id: workshops.id, name: workshops.name }).from(workshops).where(eq(workshops.id, workshopId));
  if (!ws) throw new Oops('Không tìm thấy xưởng này. Mở lại app để tải danh sách mới.');
  const [made] = await db.insert(nfcTags).values({ uid, workshopId }).onConflictDoNothing().returning({ id: nfcTags.id });
  if (made) await log(w.adminId, 'Thêm chip từ app', uid, { href: '/quan-tri/nfc', detail: ws.name });
  const tag = (await db.query.nfcTags.findFirst({ where: eq(nfcTags.uid, uid), with: { workshop: { columns: { name: true } } } }))!;
  if (tag.disabled) throw new Oops('Chip này đang bị khóa trên web. Mở khóa ở trang Chip NFC rồi ghi lại.');
  if (tag.workshopId && tag.workshopId !== workshopId) throw new Oops(`Chip này đã cấp cho ${tag.workshop?.name ?? 'xưởng khác'}. Chọn đúng xưởng đó rồi chạm lại.`);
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
export async function doneChip(w: { adminId: string; device: string }, body: { uid?: unknown }) {
  const uid = chipUid(body.uid), [t] = await db.update(nfcTags).set({ writtenAt: new Date(), writtenUrl: await siteUrl() }).where(eq(nfcTags.uid, uid)).returning({ id: nfcTags.id });
  if (!t) throw new Oops('Chip này chưa có trên web. Chạm lại từ đầu.');
  await log(w.adminId, 'Ghi xong chip', uid, { href: '/quan-tri/nfc', detail: w.device });
  return {};
}
export const dropWriterBy = async (id: string) => { await db.delete(nfcWriters).where(eq(nfcWriters.id, id)); };
