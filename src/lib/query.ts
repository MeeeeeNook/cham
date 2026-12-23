import { and, eq, ilike, or, sql, type AnyColumn, type SQL } from 'drizzle-orm';
import 'server-only';
import { db, workshops } from '@/db';
/** Các xưởng đang được phép hiển thị. */
export const live = () => db.select({ id: workshops.id }).from(workshops).where(eq(workshops.status, 'approved'));
export type SP = Promise<Record<string, string | string[] | undefined>>;
export const one = (v: string | string[] | undefined) => (Array.isArray(v) ? v[0] : v) ?? '';
export const pageNo = (v: string) => Math.min(500, Math.max(1, parseInt(v, 10) || 1));
export const like = (q: string) => `%${q.replace(/[\\%_]/g, (c) => '\\' + c)}%`;
const MARK: [string, string][] = [['a', 'áàảãạăắằẳẵặâấầẩẫậ'], ['e', 'éèẻẽẹêếềểễệ'], ['i', 'íìỉĩị'], ['o', 'óòỏõọôốồổỗộơớờởỡợ'], ['u', 'úùủũụưứừửữự'], ['y', 'ýỳỷỹỵ'], ['d', 'đ']];
const FROM = MARK.map(([, v]) => v + v.toUpperCase()).join(''), TO = MARK.map(([k, v]) => k.repeat(v.length * 2)).join('');
export const plain = (s: string) => s.normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/[đĐ]/g, 'd').toLowerCase();
const SKIP = new Set(['xuong', 'workshop', 'workshops', 'lang', 'nghe', 'village', 'villages', 'the', 'a', 'an', 'of', 'in', 'at', 'to', 'for', 'and', 'va', 'o', 'tai', 'cho', 'cua']);
/** Một chữ: khớp từ đầu tiếng, bỏ dấu. Gõ có dấu thì phải đúng dấu. */
export function has(col: AnyColumn, w: string) {
  const loose = sql<boolean>`translate(${col}, ${FROM}, ${TO}) ~* ${`\\m${plain(w).replace(/[^a-z0-9]/g, '\\$&')}`}`;
  return [...w].some((ch) => FROM.includes(ch)) ? and(loose, ilike(col, like(w)))! : loose;
}
/** Câu tìm nhiều chữ: mỗi chữ phải có ở ít nhất một cột, không cần liền nhau. "hanoi" viết liền cũng ra Hà Nội. */
export function match(q: string, cols: AnyColumn[], also: (w: string) => (SQL | undefined)[] = () => []) {
  const all = q.normalize('NFC').split(/[\s,;]+/).filter(Boolean), keep = all.filter((w) => !SKIP.has(plain(w))), ws = keep.length ? keep : all;
  const each = and(...ws.map((w) => or(...cols.map((c) => has(c, w)), ...also(w))));
  const one = plain(q).replace(/\s+/g, '');
  return all.length === 1 && one.length >= 5 ? or(each, ...cols.map((c) => sql<boolean>`replace(translate(${c}, ${FROM}, ${TO}), ' ', '') ilike ${like(one)}`)) : each;
}
