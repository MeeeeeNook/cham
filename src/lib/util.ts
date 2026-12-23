import { createHash, randomBytes, randomInt } from 'node:crypto';
import { L } from './fmt';

export const sha = (s: string) => createHash('sha256').update(s).digest('hex');
export const token = () => randomBytes(32).toString('base64url');

// Bỏ 0/O, 1/I/L để đọc và gõ tay không nhầm.
const ALPHA = '23456789ABCDEFGHJKMNPQRSTUVWXYZ';
export const code = (n: number) => Array.from({ length: n }, () => ALPHA[randomInt(ALPHA.length)]).join('');

export function slugify(s: string) {
  return s.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/đ/g, 'd').replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '').slice(0, 60) || 'co-so';
}

const EN: Record<string, string> = { 'họ tên': 'your name', 'số điện thoại hoặc email': 'a phone number or email', 'số điện thoại': 'the phone number', 'tên người nhận': 'the recipient name', 'địa chỉ': 'the address', 'tỉnh thành': 'the province', 'lời nhắn': 'the message', 'mã sở hữu': 'the ownership code', 'mã hộ chiếu': 'the passport number', 'mô tả': 'the description', 'nhận xét': 'the review', 'số sao': 'a star rating', 'số lượng': 'the quantity', 'liên hệ': 'the contact' };
const en = (l: string) => EN[l] ?? 'this field';

export class Oops extends Error {} // lỗi nói được với người dùng

type Opt = { max?: number; min?: number; required?: boolean };
export function str(fd: FormData, key: string, label: string, { max = 200, min = 0, required = false }: Opt = {}) {
  const v = String(fd.get(key) ?? '').replace(/\r\n/g, '\n').trim();
  if (required && !v) throw new Oops(L(`Bạn chưa nhập ${label}.`, `Please enter ${en(label)}.`));
  if (v && v.length < min) throw new Oops(L(`Phần ${label} cần ít nhất ${min} ký tự.`, `Please write at least ${min} characters for ${en(label)}.`));
  if (v.length > max) throw new Oops(L(`Phần ${label} dài quá ${max} ký tự.`, `Please keep ${en(label)} under ${max} characters.`));
  return v;
}
export function int(fd: FormData, key: string, label: string, { max = 2_000_000_000, min = 0, required = false }: Opt = {}) {
  const raw = String(fd.get(key) ?? '').replace(/[.\s,₫đ]/g, '');
  if (!raw) { if (required) throw new Oops(L(`Bạn chưa nhập ${label}.`, `Please enter ${en(label)}.`)); return null; }
  const n = Number(raw);
  if (!Number.isInteger(n) || n < min || n > max) throw new Oops(L(`Phần ${label} phải là số từ ${min.toLocaleString('vi-VN')} đến ${max.toLocaleString('vi-VN')}.`, `Please enter a number from ${min} to ${max} for ${en(label)}.`));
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
  if (!v) throw new Oops(L('Không tìm thấy mục này. Tải lại trang rồi thử lại.', 'We could not find this item. Reload the page and try again.'));
  return v;
}
export function normPhone(s: string) {
  let p = s.replace(/[\s.\-()]/g, '');
  if (p.startsWith('+84')) p = '0' + p.slice(3);
  else if (/^84\d{9}$/.test(p)) p = '0' + p.slice(2);
  return /^0\d{9}$/.test(p) ? p : null;
}
export const normEmail = (s: string) => (/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(s) ? s.toLowerCase() : null);
