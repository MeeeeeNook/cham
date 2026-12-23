import { isCraft, PROVINCES, type Craft } from './format';
export const HANOI_HERITAGE_MARKER = 'villages_hanoi_heritage_20261224_v1';
const expected = {
  'kieu-ky': { name: 'Kiêu Kỵ', ward: 'Thôn Kiêu Kỵ, xã Gia Lâm', craft: 'khac' },
  'dao-thuc': { name: 'Đào Thục', ward: 'Thôn Đào Thục, xã Thư Lâm', craft: 'go' },
} as const;
export const isHanoiHeritageVillageSlug = (slug: string) => Object.hasOwn(expected,slug);
export type HanoiHeritageVillage = { slug: keyof typeof expected; name: string; province: string; ward: string; craft: Craft; summary: [string,string]; about: [string,string]; sources: string[] };
const pair = (x: unknown): x is [string,string] => Array.isArray(x) && x.length === 2 && x.every(s => typeof s === 'string' && s.trim().length > 0);
function isSource(x: unknown) {
  if (typeof x !== 'string') return false;
  try { const u = new URL(x); return u.protocol === 'https:' && !!u.hostname && !u.username && !u.password; } catch { return false; }
}
/** Exact two-record editorial release; no arbitrary input or invented map fields. */
export function parseHanoiHeritageVillages(raw: unknown): HanoiHeritageVillage[] {
  if (!Array.isArray(raw) || raw.length !== 2) throw new Error('Cần đúng hai hồ sơ di sản Hà Nội.');
  const rows = raw as HanoiHeritageVillage[], slugs = new Set<string>();
  for (const e of rows) {
    const identity = e && Object.hasOwn(expected,e.slug) ? expected[e.slug] : undefined;
    if (!identity || slugs.has(e.slug) || e.name !== identity.name || e.ward !== identity.ward || e.craft !== identity.craft || e.province !== 'Hà Nội' ||
        !PROVINCES.includes(e.province as typeof PROVINCES[number]) || !isCraft(e.craft) || !pair(e.summary) || !pair(e.about) ||
        !Array.isArray(e.sources) || new Set(e.sources).size < 2 || !e.sources.every(isSource) ||
        Object.keys(e).some(k => !['slug','name','province','ward','craft','summary','about','sources'].includes(k))) throw new Error('Hồ sơ di sản Hà Nội không hợp lệ.');
    slugs.add(e.slug);
  }
  return rows;
}
export const allowHanoiHeritageVillages = (env: Record<string, string | undefined>) => env.SEED_REGIONAL_VILLAGES !== '0' && (env.VERCEL_ENV !== 'preview' || env.SEED_REGIONAL_VILLAGES === '1');
