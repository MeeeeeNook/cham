import { CRAFTS } from './format';
import { KINDS, type PostKind } from './posts';

/** Internal format. Sources are kept in the reviewed manifest, never in public article bodies. */
export type DemoGuide = {
  slug: string; kind: Exclude<PostKind, 'community'>; village?: string; craft: string;
  title: [string, string]; excerpt: [string, string]; body: [string, string];
  tags: string[]; sources: string[];
};
export const DEMO_GUIDE_AUTHOR = { email: 'bien-tap-demo@cham.test', name: 'CHẠM (Demo)' } as const;
const slugOk = (s: unknown): s is string => typeof s === 'string' && /^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(s) && s.length <= 120;
function pair(value: unknown, key: string, max: [number, number], min = 1): [string, string] {
  if (!Array.isArray(value) || value.length !== 2 || value.some((s, i) => typeof s !== 'string' || s.trim().length < min || s.length > max[i])) {
    throw new Error(`${key}: cần đủ nội dung Việt và Anh, giới hạn ${max.join("/")} ký tự.`);
  }
  return [value[0].trim(), value[1].trim()];
}
function validSource(s: unknown) {
  if (typeof s !== 'string') return false;
  try { const u = new URL(s); return u.protocol === 'https:' && !!u.hostname && !u.username && !u.password; }
  catch { return false; }
}
export function parseDemoGuides(input: unknown): DemoGuide[] {
  if (!Array.isArray(input) || !input.length || input.length > 100) throw new Error('Mỗi tệp phải có 1–100 bài.');
  const seen = new Set<string>();
  return input.map((item, i) => {
    if (!item || typeof item !== 'object' || Array.isArray(item)) throw new Error(`Bài ${i + 1}: cần đối tượng JSON.`);
    const x = item as Record<string, unknown>;
    if (!slugOk(x.slug) || seen.has(x.slug)) throw new Error(`Bài ${i + 1}: slug không hợp lệ hoặc bị trùng.`);
    seen.add(x.slug);
    if (typeof x.kind !== 'string' || !Object.hasOwn(KINDS, x.kind) || x.kind === 'community') throw new Error(`${x.slug}: không hỗ trợ loại bài này.`);
    if (typeof x.craft !== 'string' || (x.craft !== '' && !Object.hasOwn(CRAFTS, x.craft))) throw new Error(`${x.slug}: mã nghề không hợp lệ.`);
    if (x.village !== undefined && !slugOk(x.village)) throw new Error(`${x.slug}: mã làng không hợp lệ.`);
    if (!Array.isArray(x.tags) || x.tags.length > 6 || x.tags.some(s => typeof s !== 'string' || !s.trim() || s.length > 60)) throw new Error(`${x.slug}: thẻ không hợp lệ.`);
    if (!Array.isArray(x.sources) || !x.sources.length || x.sources.length > 20 || !x.sources.every(validSource)) throw new Error(`${x.slug}: cần nguồn HTTPS để chủ dự án kiểm chứng.`);
    const body = pair(x.body, `${x.slug}.body`, [20000, 24000], 80);
    if (body.some(s => /https?:\/\//i.test(s))) throw new Error(`${x.slug}: để nguồn ngoài thân bài, trong sources.`);
    return { slug: x.slug, kind: x.kind as DemoGuide['kind'], village: x.village as string | undefined, craft: x.craft,
      title: pair(x.title, `${x.slug}.title`, [140, 160], 6), excerpt: pair(x.excerpt, `${x.slug}.excerpt`, [300, 320]), body,
      tags: [...new Set(x.tags.map(s => s.trim()))], sources: [...new Set(x.sources as string[])] };
  });
}
export function combineDemoGuides(batches: DemoGuide[][]) {
  return parseDemoGuides(batches.flat());
}
