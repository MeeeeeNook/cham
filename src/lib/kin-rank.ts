import { sameKnownCraft } from './relevance';

/** Craft, materials, techniques and patterns determine eligibility. Story and origin can only rank eligible pieces. */
const W = { materials: 3, technique: 2.5, pattern: 2, source: 1.5, story: 1 } as const;
type K = keyof typeof W;
const PRIMARY = ['materials', 'technique', 'pattern'] as const;
const KEYS = Object.keys(W) as K[];
const STOP = new Set('và của là một các những cho với không có được trong từ rồi khi này đó thì mà như để bằng tay làm món cái chiếc người dùng đồ vật màu sắc kiểu dáng đẹp mới cao cấp tinh tế thủ công truyền thống hiện đại hoa văn họa tiết chất liệu kỹ thuật tự nhiên sản phẩm chưa rõ chưa xác định không biết chưa có không áp dụng khác tùy theo trống mẫu bền chắc tốt việt nam trắng đen đỏ xanh vàng nâu xám cao thấp lớn nhỏ the a an of and or with on from for in is to it by this that as at make made handmade handcrafted craft hand product item piece design pattern material technique traditional modern natural quality beautiful unknown unspecified none not applicable n/a other sample durable strong good white black red blue yellow brown grey gray large small'.split(' '));
const words = (s: string) => new Set(s.toLowerCase().normalize('NFC').split(/[^\p{L}\p{N}]+/u).filter(w => w.length > 1 && !STOP.has(w) && !/^\d+$/.test(w)));
export type Why = 'materials' | 'technique' | 'pattern' | 'craft';
type Product = { id: string; craft: string; workshopId: string; workshop: { villageId: string | null } } & Record<K,string>;

export function rankKin<T extends Product>(me: T, all: readonly T[], take = 4, skip?: string): { p: T; s: number; why: Why }[] {
  const bag = new Map([me, ...all].map(p => [p.id, Object.fromEntries(KEYS.map(k => [k, words(p[k])])) as Record<K,Set<string>>]));
  const df = new Map<string, number>();
  for (const b of bag.values()) for (const w of new Set(KEYS.flatMap(k => [...b[k]]))) df.set(w, (df.get(w) ?? 0) + 1);
  const idf = (w: string) => Math.log(1 + bag.size / (df.get(w) ?? 1)), mine = bag.get(me.id)!;
  const result: {p:T;s:number;why:Why}[] = [];
  for (const p of all) {
    if (p.id === me.id || p.workshopId === skip) continue;
    const b = bag.get(p.id)!, part = {} as Record<K, number>, counts = {} as Record<K,number>;
    let s = 0;
    for (const k of KEYS) {
      let hit = 0, tot = 0, count = 0;
      for (const w of mine[k]) { tot += idf(w); if (b[k].has(w)) { hit += idf(w); count++; } }
      for (const w of b[k]) if (!mine[k].has(w)) tot += idf(w);
      part[k] = tot ? hit / tot : 0; counts[k] = count;
      s += W[k] * part[k];
    }
    const sameCraft = sameKnownCraft(p.craft,me.craft);
    // Require significant overlap or an exact substantive descriptor in the same field.
    // One shared word inside otherwise different descriptions, or generic filler, is insufficient.
    const strong = PRIMARY.filter(k => (counts[k] >= 2 && part[k] >= .28)
      || (counts[k] > 0 && counts[k] === mine[k].size && counts[k] === b[k].size
        && me[k].toLowerCase().normalize('NFC').trim() === p[k].toLowerCase().normalize('NFC').trim()));
    if (!sameCraft && !strong.length) continue;
    const reason = strong.sort((a,b) => W[b] * part[b] - W[a] * part[a])[0] ?? 'craft';
    if (sameCraft) s += 1;
    if (p.workshop.villageId && p.workshop.villageId === me.workshop.villageId) s += .4;
    if (p.workshopId === me.workshopId) s -= .8;
    result.push({p,s,why:reason});
  }
  return result.sort((a,b) => b.s-a.s || a.p.id.localeCompare(b.p.id)).slice(0,take);
}
