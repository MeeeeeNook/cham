import { randomBytes, scrypt as _s, timingSafeEqual } from 'node:crypto';
import { promisify } from 'node:util';
const scrypt = promisify(_s) as (p: string, s: Buffer, l: number, o: object) => Promise<Buffer>;
const O = { N: 32768, r: 8, p: 1, maxmem: 64 * 1024 * 1024 };

export async function hashPassword(p: string) {
  const salt = randomBytes(16);
  return `scrypt$${salt.toString('base64')}$${(await scrypt(p.normalize('NFKC'), salt, 32, O)).toString('base64')}`;
}
export async function checkPassword(p: string, stored: string) {
  const [, s, h] = stored.split('$');
  const want = Buffer.from(h, 'base64');
  return timingSafeEqual(await scrypt(p.normalize('NFKC'), Buffer.from(s, 'base64'), 32, O), want);
}
