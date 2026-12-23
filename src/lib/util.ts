import { createHash, randomBytes, randomInt } from 'node:crypto';

export const sha = (s: string) => createHash('sha256').update(s).digest('hex');
export const token = () => randomBytes(32).toString('base64url');

// Bỏ 0/O, 1/I/L để đọc và gõ tay không nhầm.
const ALPHA = '23456789ABCDEFGHJKMNPQRSTUVWXYZ';
export const code = (n: number) => Array.from({ length: n }, () => ALPHA[randomInt(ALPHA.length)]).join('');

export function slugify(s: string) {
  return s.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/đ/g, 'd').replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '').slice(0, 60) || 'co-so';
}

export class Oops extends Error {} // lỗi nói được với người dùng

type Opt = { max?: number; min?: number; required?: boolean };
export function str(fd: FormData, key: string, label: string, { max = 200, min = 0, required = false }: Opt = {}) {
  const v = String(fd.get(key) ?? '').replace(/\r\n/g, '\n').trim();
  if (required && !v) throw new Oops(`Bạn chưa nhập ${label}.`);
  if (v && v.length < min) throw new Oops(`Phần ${label} cần ít nhất ${min} ký tự.`);
  if (v.length > max) throw new Oops(`Phần ${label} dài quá ${max} ký tự.`);
  return v;
}
export function int(fd: FormData, key: string, label: string, { max = 2_000_000_000, min = 0, required = false }: Opt = {}) {
  const raw = String(fd.get(key) ?? '').replace(/[.\s,₫đ]/g, '');
  if (!raw) { if (required) throw new Oops(`Bạn chưa nhập ${label}.`); return null; }
  const n = Number(raw);
  if (!Number.isInteger(n) || n < min || n > max) throw new Oops(`Phần ${label} phải là số từ ${min.toLocaleString('vi-VN')} đến ${max.toLocaleString('vi-VN')}.`);
  return n;
}
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
export const isId = (s: unknown): s is string => typeof s === 'string' && UUID.test(s);
export function uid(fd: FormData, key: string) {
  const v = String(fd.get(key) ?? '');
  return isId(v) ? v : null;
}
export function mustId(fd: FormData, key = 'id') {
  const v = uid(fd, key);
  if (!v) throw new Oops('Không tìm thấy mục này. Tải lại trang rồi thử lại.');
  return v;
}
export function normPhone(s: string) {
  let p = s.replace(/[\s.\-()]/g, '');
  if (p.startsWith('+84')) p = '0' + p.slice(3);
  else if (/^84\d{9}$/.test(p)) p = '0' + p.slice(2);
  return /^0\d{9}$/.test(p) ? p : null;
}
export const normEmail = (s: string) => (/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(s) ? s.toLowerCase() : null);
