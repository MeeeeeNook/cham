import 'server-only';
import { createHmac, timingSafeEqual } from 'node:crypto';
import { and, eq, lt } from 'drizzle-orm';
import { db, nfcTags } from '@/db';
import { checkMac, decryptPicc, tagKeys } from './nfc';
import { secret } from './settings';

export const nfcMaster = async () => (/^[0-9a-f]{32}$/i.test(process.env.NFC_MASTER_KEY ?? '') ? process.env.NFC_MASTER_KEY! : secret('nfc_master'));
const sign = async (s: string) => createHmac('sha256', await secret('tap_sign')).update(s).digest('base64url').slice(0, 22);

/** Kết quả chạm còn giá trị 10 phút, nên gửi lại đường dẫn cho người khác thì không còn tác dụng. */
export async function tapProof(code: string, virtual: boolean) {
  const body = `${Math.floor(Date.now() / 1000) + 600}.${virtual ? 1 : 0}`;
  return `${body}.${await sign(`${code}.${body}`)}`;
}
export async function readProof(code: string, k: string | undefined): Promise<null | { fresh: boolean; virtual: boolean }> {
  const m = /^(\d+)\.([01])\.([\w-]{22})$/.exec(k ?? '');
  if (!m) return null;
  if (!timingSafeEqual(Buffer.from(await sign(`${code}.${m[1]}.${m[2]}`)), Buffer.from(m[3]))) return null;
  return { fresh: Number(m[1]) > Date.now() / 1000, virtual: m[2] === '1' };
}
export type Tap = { state: 'ok'; code: string; proof: string } | { state: 'bad' | 'replay' | 'empty' | 'off' };
export async function verifyTap(e: string, m: string): Promise<Tap> {
  const master = await nfcMaster();
  const picc = decryptPicc(tagKeys(master, '').meta, e);
  if (!picc) return { state: 'bad' };
  const uid = picc.uid.toString('hex').toUpperCase();
  if (!checkMac(tagKeys(master, uid).file, picc.uid, picc.counter, m)) return { state: 'bad' };
  const tag = await db.query.nfcTags.findFirst({ where: eq(nfcTags.uid, uid), with: { passport: { columns: { code: true } } } });
  if (!tag) return { state: 'bad' };
  if (tag.disabled) return { state: 'off' };
  // Bộ đếm chỉ được tăng. Cập nhật có điều kiện để hai yêu cầu cùng lúc không lọt cả hai.
  const moved = await db.update(nfcTags).set({ counter: picc.counter }).where(and(eq(nfcTags.id, tag.id), lt(nfcTags.counter, picc.counter))).returning({ id: nfcTags.id });
  if (!moved.length) return { state: 'replay' };
  if (!tag.passport) return { state: 'empty' };
  return { state: 'ok', code: tag.passport.code, proof: await tapProof(tag.passport.code, tag.virtual) };
}
