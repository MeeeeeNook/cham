/** Scope-locked manifest: exactly six reviewed original editorial posts. */
export const COMMUNITY_RELEASE = 'demo_community_20261224_v1';
export const COMMUNITY_SLUGS = [
  'cham-demo-chon-luc-bao-quan', 'cham-demo-nguoi-lam-ghi-gi', 'cham-demo-tham-lang-nghe',
  'cham-demo-bang-chung-nhan-dien', 'cham-demo-mon-qua-giay-noi', 'cham-demo-doc-ho-chieu-can-than',
] as const;
type CommunitySlug = typeof COMMUNITY_SLUGS[number];
export type DemoCommunityPost = {
  slug: CommunitySlug; kind: 'community' | 'guide';
  labelVi: string; labelEn: string; titleVi: string; titleEn: string;
  excerptVi: string; excerptEn: string; bodyVi: string; bodyEn: string;
};
const labels = ['Bài biên tập minh họa', 'Illustrative editorial post'];
const prefixes = ['[Bài biên tập minh họa của CHẠM]', '[Illustrative CHẠM editorial post]'];
function str(x: unknown, min: number, max: number, field: string): string {
  if (typeof x !== 'string' || x.trim().length < min || x.length > max || /https?:\/\//i.test(x)) throw new Error(`Invalid reviewed community field: ${field}`);
  return x.trim();
}
export function parseCommunityPosts(input: unknown): DemoCommunityPost[] {
  if (!Array.isArray(input) || input.length !== COMMUNITY_SLUGS.length) throw new Error('Expected exactly six reviewed community posts.');
  const seen = new Set<string>(), titleVi = new Set<string>(), titleEn = new Set<string>();
  return input.map((raw, i) => {
    if (!raw || typeof raw !== 'object' || Array.isArray(raw)) throw new Error('Invalid reviewed community record.');
    const x = raw as Record<string, unknown>, slug = x.slug as CommunitySlug;
    if (!COMMUNITY_SLUGS.includes(slug) || seen.has(slug)) throw new Error(`Invalid or duplicate community slug at ${i}.`);
    seen.add(slug);
    const kind = slug === COMMUNITY_SLUGS[5] ? 'guide' : 'community';
    if (x.kind !== kind || x.labelVi !== labels[0] || x.labelEn !== labels[1]) throw new Error(`${slug}: invalid editorial kind or label.`);
    const titleV = str(x.titleVi, 6, 140, 'titleVi'), titleE = str(x.titleEn, 6, 160, 'titleEn');
    if (titleVi.has(titleV) || titleEn.has(titleE)) throw new Error('Duplicate community title.');
    titleVi.add(titleV); titleEn.add(titleE);
    const bodyVi = str(x.bodyVi, 100, 6000, 'bodyVi'), bodyEn = str(x.bodyEn, 100, 6000, 'bodyEn');
    for (const [body, prefix] of [[bodyVi, prefixes[0]], [bodyEn, prefixes[1]]]) {
      if (!body.startsWith(prefix+'\n\n')) throw new Error(`${slug}: missing editorial disclaimer.`);
      // Same whitespace word-count convention as the site's article-length filters.
      const words = body.split(/\s+/).length;
      if (kind === 'community' ? words < 100 || words > 250 : words < 400 || words > 700) throw new Error(`${slug}: body word count out of range.`);
    }
    return { slug, kind, labelVi:labels[0], labelEn:labels[1], titleVi:titleV, titleEn:titleE,
      excerptVi:str(x.excerptVi, 6, 300, 'excerptVi'), excerptEn:str(x.excerptEn, 6, 320, 'excerptEn'), bodyVi, bodyEn };
  });
}
