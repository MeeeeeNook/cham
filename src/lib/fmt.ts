import { EN } from './en';
import { CRAFTS, ORDER_STATUS, REPORT_REASON, type Craft } from './format';
export type Lang = 'vi' | 'en';
const TZ = 'Asia/Ho_Chi_Minh', SEP = '\u0001';
/** Ghép hai thứ tiếng vào một chuỗi, dùng cho thông báo và lỗi. Chọn lại bằng pick(). */
export const L = (vi: string, en: string) => vi + SEP + en;
export const pick = (s: string, lang: Lang) => { const [vi, en] = s.split(SEP); return lang === 'en' ? en || EN[vi] || vi : vi; };

export const CRAFT_EN: Record<Craft, string> = { gom: 'Ceramics', lua: 'Silk', det: 'Handweaving', may: 'Rattan, bamboo, sedge', sonmai: 'Lacquer', go: 'Woodwork', non: 'Conical hats', giay: 'Paper, folk prints', kimloai: 'Metalwork', da: 'Stone carving', theu: 'Embroidery', khac: 'Other crafts' };
const ORDER_EN = { pending: 'Awaiting confirmation', confirmed: 'Being prepared', shipping: 'On its way', done: 'Completed', cancelled: 'Cancelled' } as const;
const REASON_EN = { fake: 'Suspected fake', tag: 'Tag copied or swapped', wrong: 'Record does not match the piece', other: 'Something else' } as const;
const fill = (s: string, a: unknown[]) => (a.length ? s.replace(/\{(\d)\}/g, (_, i) => { const v = a[Number(i)]; return v == null || v === false ? '' : String(v); }) : s);
export function makeF(lang: Lang) {
  const en = lang === 'en', loc = en ? 'en-GB' : 'vi-VN';
  const day = (d: Date | string) => new Date(d).toLocaleDateString(loc, { day: '2-digit', month: en ? 'short' : '2-digit', year: 'numeric', timeZone: TZ });
  return {
    lang, en, t: (vi: string, e: string) => (en ? e : vi),
    /** Chữ của khu quản lý: tra bản tiếng Anh trong từ điển, {0} {1} là chỗ điền. */
    T: (vi: string, ...a: unknown[]) => fill(en ? EN[vi] ?? vi : vi, a),
    /** Nội dung do xưởng nhập: có bản tiếng Anh thì dùng, không thì giữ tiếng Việt. */
    c: (vi: string, e?: string | null) => (en && e ? e : vi),
    money: (n: number) => (en ? 'VND ' + n.toLocaleString('en-US') : n.toLocaleString('vi-VN') + ' đ'),
    num: (n: number) => n.toLocaleString(en ? 'en-US' : 'vi-VN'),
    day,
    when: (d: Date | string) => new Date(d).toLocaleString(loc, { hour: '2-digit', minute: '2-digit', day: '2-digit', month: en ? 'short' : '2-digit', year: 'numeric', timeZone: TZ }),
    ago(d: Date | string) {
      const m = Math.floor((Date.now() - new Date(d).getTime()) / 60000), p = (n: number, vi: string, e: string) => (en ? `${n} ${e}${n === 1 ? '' : 's'} ago` : `${n} ${vi} trước`);
      return m < 1 ? (en ? 'just now' : 'vừa xong') : m < 60 ? p(m, 'phút', 'minute') : m < 1440 ? p(Math.floor(m / 60), 'giờ', 'hour') : m < 10080 ? p(Math.floor(m / 1440), 'ngày', 'day') : day(d);
    },
    crafts: (en ? CRAFT_EN : CRAFTS) as Record<Craft, string>,
    craftName: (k: string) => (en ? CRAFT_EN : CRAFTS)[k as Craft] ?? (en ? 'Handicraft' : 'Nghề thủ công'),
    orderStatus: (en ? ORDER_EN : ORDER_STATUS) as Record<keyof typeof ORDER_STATUS, string>,
    reasons: (en ? REASON_EN : REPORT_REASON) as Record<string, string>,
  };
}
export type F = ReturnType<typeof makeF>;
