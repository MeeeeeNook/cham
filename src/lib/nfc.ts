/**
 * Xác thực tem NTAG 424 DNA (chế độ SUN/SDM, AES-128) theo tài liệu AN12196 của NXP.
 * Mỗi lần chạm, chip tự ghi vào đường dẫn: e = UID và bộ đếm đã mã hóa, m = chữ ký CMAC.
 */
import { createCipheriv, createDecipheriv, createHmac, timingSafeEqual } from 'node:crypto';

const ecb = (key: Buffer, b: Buffer) => {
  const c = createCipheriv('aes-128-ecb', key, null).setAutoPadding(false);
  return Buffer.concat([c.update(b), c.final()]);
};
const dbl = (b: Buffer) => {
  const o = Buffer.alloc(16);
  for (let i = 0; i < 16; i++) o[i] = ((b[i] << 1) | (i < 15 ? b[i + 1] >> 7 : 0)) & 0xff;
  if (b[0] & 0x80) o[15] ^= 0x87;
  return o;
};
const xor = (a: Buffer, b: Buffer) => Buffer.from(a.map((x, i) => x ^ b[i]));

export function cmac(key: Buffer, msg: Buffer) {
  const k1 = dbl(ecb(key, Buffer.alloc(16)));
  const n = Math.max(1, Math.ceil(msg.length / 16));
  const last = Buffer.alloc(16);
  const tail = msg.subarray((n - 1) * 16);
  tail.copy(last);
  const full = tail.length === 16;
  if (!full) last[tail.length] = 0x80;
  let x: Buffer = Buffer.alloc(16);
  for (let i = 0; i < n - 1; i++) x = ecb(key, xor(x, msg.subarray(i * 16, i * 16 + 16)));
  return ecb(key, xor(xor(x, last), full ? k1 : dbl(k1)));
}
const le24 = (n: number) => Buffer.from([n & 255, (n >> 8) & 255, (n >> 16) & 255]);

function sdmMac(fileKey: Buffer, uid: Buffer, ctr: number) {
  const sv2 = Buffer.concat([Buffer.from('3CC300010080', 'hex'), uid, le24(ctr)]);
  const full = cmac(cmac(fileKey, sv2), Buffer.alloc(0));
  return Buffer.from(full.filter((_, i) => i % 2 === 1)); // 8 byte ở vị trí lẻ
}
export function decryptPicc(metaKey: Buffer, e: string) {
  if (!/^[0-9a-f]{32}$/i.test(e)) return null;
  const d = createDecipheriv('aes-128-cbc', metaKey, Buffer.alloc(16)).setAutoPadding(false);
  const p = Buffer.concat([d.update(Buffer.from(e, 'hex')), d.final()]);
  if (p[0] !== 0xc7) return null; // có UID 7 byte và bộ đếm
  return { uid: p.subarray(1, 8), counter: p[8] | (p[9] << 8) | (p[10] << 16) };
}
export function checkMac(fileKey: Buffer, uid: Buffer, counter: number, m: string) {
  if (!/^[0-9a-f]{16}$/i.test(m)) return false;
  return timingSafeEqual(sdmMac(fileKey, uid, counter), Buffer.from(m, 'hex'));
}
/** Khóa riêng cho từng chip, suy ra từ khóa gốc. Lộ một chip không ảnh hưởng chip khác. */
export function tagKeys(master: string, uid: string) {
  const d = (s: string) => createHmac('sha256', Buffer.from(master, 'hex')).update(s).digest().subarray(0, 16);
  return { app: d(`cham:app:${uid.toUpperCase()}`), meta: d('cham:meta'), file: d(`cham:file:${uid.toUpperCase()}`) };
}
/** Tạo đường dẫn giống hệt chip thật, dùng cho tem thử. */
export function simulateTap(master: string, uid: string, counter: number) {
  const k = tagKeys(master, uid);
  const u = Buffer.from(uid, 'hex');
  const c = createCipheriv('aes-128-cbc', k.meta, Buffer.alloc(16)).setAutoPadding(false);
  const e = Buffer.concat([c.update(Buffer.concat([Buffer.from([0xc7]), u, le24(counter), Buffer.alloc(5, 0x2a)])), c.final()]);
  return { e: e.toString('hex').toUpperCase(), m: sdmMac(k.file, u, counter).toString('hex').toUpperCase() };
}
