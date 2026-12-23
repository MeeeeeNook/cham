import 'server-only';
import { and, eq, inArray } from 'drizzle-orm';
import { db, products } from '@/db';
import { live } from './query';

/**
 * Craft DNA: so hai món theo sáu chiều của đề án (nguồn gốc, vật liệu, kỹ thuật, nghệ nhân, hoa văn, câu chuyện).
 * Hiện so theo từ khóa có trọng số, từ hiếm được tính nhiều hơn. Không dùng lượt mua, nên làng nhỏ không bị khuất.
 */
const W = { materials: 3, technique: 2.5, pattern: 2, source: 1.5, story: 1 } as const;
type K = keyof typeof W;
const STOP = new Set('và của là một các những cho với không có được trong từ rồi khi này đó thì mà như để bằng tay làm món cái chiếc người'.split(' '));
const words = (s: string) => new Set(s.toLowerCase().normalize('NFC').split(/[^\p{L}\p{N}]+/u).filter((w) => w.length > 1 && !STOP.has(w) && !/^\d+$/.test(w)));
export type Why = 'materials' | 'technique' | 'pattern' | 'craft' | 'near';

export async function kinOf(id: string, take = 4, skip?: string) {
  const all = await db.query.products.findMany({ where: and(eq(products.status, 'active'), inArray(products.workshopId, live())), limit: 600, with: { workshop: true, images: { orderBy: (i, { asc }) => asc(i.position), limit: 1 } } });
  const me = all.find((p) => p.id === id) ?? (await db.query.products.findFirst({ where: eq(products.id, id), with: { workshop: true, images: true } }));
  if (!me) return [];
  const keys = Object.keys(W) as K[], bag = new Map([me, ...all].map((p) => [p.id, Object.fromEntries(keys.map((k) => [k, words(p[k])])) as Record<K, Set<string>>]));
  const df = new Map<string, number>();
  for (const b of bag.values()) for (const w of new Set(keys.flatMap((k) => [...b[k]]))) df.set(w, (df.get(w) ?? 0) + 1);
  const idf = (w: string) => Math.log(1 + bag.size / (df.get(w) ?? 1)), mine = bag.get(me.id)!;
  return all.filter((p) => p.id !== me.id && p.workshopId !== skip).map((p) => {
    const b = bag.get(p.id)!, part = {} as Record<K, number>;
    let s = 0;
    for (const k of keys) {
      let hit = 0, tot = 0;
      for (const w of mine[k]) { tot += idf(w); if (b[k].has(w)) hit += idf(w); }
      for (const w of b[k]) if (!mine[k].has(w)) tot += idf(w);
      part[k] = tot ? hit / tot : 0; s += W[k] * part[k];
    }
    if (p.craft === me.craft) s += 1;
    if (p.workshop.villageId && p.workshop.villageId === me.workshop.villageId) s += 0.4;
    if (p.workshopId === me.workshopId) s -= 0.8; // ưu tiên giới thiệu làng khác
    const top = (['materials', 'technique', 'pattern'] as const).reduce((a, k) => (part[k] > part[a] ? k : a), 'materials' as 'materials' | 'technique' | 'pattern');
    return { p, s, why: (part[top] > 0.12 ? top : p.craft === me.craft ? 'craft' : 'near') as Why };
  }).sort((a, b) => b.s - a.s || a.p.id.localeCompare(b.p.id)).slice(0, take);
}
