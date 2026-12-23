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

const EN: Record<string, string> = { 'họ tên': 'your name', 'số điện thoại hoặc email': 'a phone number or email', 'số điện thoại': 'the phone number', 'tên người nhận': 'the recipient name', 'địa chỉ': 'the address', 'tỉnh thành': 'the province', 'lời nhắn': 'the message', 'mã sở hữu': 'the claim code', 'mã hộ chiếu': 'the passport number', 'mô tả': 'the description', 'nhận xét': 'the review', 'số sao': 'a star rating', 'số lượng': 'the quantity', 'liên hệ': 'the contact', 'ngày đến': 'a date for your visit', 'số người': 'the number of people', 'nội dung': 'your message', 'tiêu đề': 'a title', 'câu trả lời': 'your answer', 'bình luận': 'a comment', 'tên xưởng': 'the workshop name', 'tên sản phẩm': 'the product name', 'chất liệu': 'the materials', 'tên nghệ nhân': 'the maker’s name', 'lý do': 'a reason', 'năm sinh': 'the year of birth', 'năm mở xưởng': 'the opening year' };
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
  if (!Number.isInteger(n) || n < min || n > max) { const f = (x: number) => (label.startsWith('năm') ? String(x) : x.toLocaleString('vi-VN')); throw new Oops(max >= 2_000_000_000 ? L(`Phần ${label} phải là số từ ${f(min)} trở lên.`, `Please enter a number of ${min} or more for ${en(label)}.`) : L(`Phần ${label} phải là số từ ${f(min)} đến ${f(max)}.`, `Please enter a number from ${min} to ${max} for ${en(label)}.`)); }
  return n;
}
/** Năm: nhận cả "500 TCN", "trước Công nguyên 500", số âm. Trả số âm cho năm trước Công nguyên. */
export function year(fd: FormData, key: string, label: string, { min = -5000, max = new Date().getFullYear() } = {}) {
  const raw = String(fd.get(key) ?? '').trim();
  if (!raw) return null;
  const bc = /tcn|trước công nguyên|\bbc(e)?\b|^-/i.test(raw), n = Number(raw.replace(/(\d)[.,](\d{3})\b/g, '$1$2').match(/\d+/)?.[0] ?? NaN) * (bc ? -1 : 1);
  if (/thế kỷ|thế kỉ|century/i.test(raw)) throw new Oops(L(`Phần ${label} cần một năm cụ thể, ước chừng cũng được, ví dụ 1650. Muốn ghi theo thế kỷ thì viết ở ô Nghề có từ khi nào.`, `Please give a year for ${en(label)}, even a rough one such as 1650. Centuries go in “Craft dates from”.`));
  if (!bc && n > 0 && n < 100) throw new Oops(L(`Phần ${label} cần đủ bốn số, ví dụ 1987. Trước Công nguyên thì ghi 500 TCN.`, `Please write all four digits for ${en(label)}, such as 1987. For BC write 500 BC.`));
  if (!Number.isInteger(n) || n === 0 || n < min || n > max) throw new Oops(L(`Phần ${label} cần là một năm, ví dụ 1987 hoặc 500 TCN.`, `Please enter a year, such as 1987 or 500 BC, for ${en(label)}.`));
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
