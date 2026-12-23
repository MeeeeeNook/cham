/** These are qualified visible openings, not unique readers or proof of human attention. */
export const ENGAGED_VIEW_MS = 3000;
export const ARTICLE_WINDOW_MS = 30 * 60 * 1000;
export const ARTICLE_READ_VERSION = 'v1';
export const ARTICLE_READ_STORAGE = 'cham_article_reads_v1';
const uuid = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
export type ViewerFlags = { id: string; demo: boolean; guest: boolean; locked: boolean; role: string };
export function eligibleArticleViewer(u: ViewerFlags | null, authorId: string | null) {
  return !u || (!u.demo && !u.guest && !u.locked && u.role !== 'admin' && u.id !== authorId);
}
export function validReadEvent(x: unknown): x is { postId: string; token: string } {
  if (!x || typeof x !== 'object') return false;
  const o = x as Record<string, unknown>;
  return Object.keys(o).length === 2 && typeof o.postId === 'string' && uuid.test(o.postId) && typeof o.token === 'string' && uuid.test(o.token);
}
/** Next may normalize its own local request URL to localhost. Use a configured
 * public origin and validated exact Host (or Vercel's forwarded host), never the
 * incoming Origin as a source of truth. Loopback development remains exact. */
export function expectedArticleOrigin(h: Headers, internalUrl: string, configured?: string, trustedProxy=false): string | null {
  const host = h.get('host')?.toLowerCase();
  const forwarded = trustedProxy ? h.get('x-forwarded-host')?.toLowerCase() : undefined;
  const safeHost = (v: string|undefined) => !!v && /^[a-z0-9.-]+(?::[0-9]{1,5})?$/.test(v);
  const loopback = (v: string) => ['localhost','127.0.0.1'].includes(v);
  try {
    const internal=new URL(internalUrl), expected=configured ? new URL(configured) : internal;
    if (!['http:','https:'].includes(expected.protocol) || expected.username || expected.password || (configured && (expected.pathname!=='/' || expected.search || expected.hash))) return null;
    if (expected.protocol==='http:' && !loopback(expected.hostname)) return null;
    if ((safeHost(host) && host===expected.host) || (safeHost(forwarded) && forwarded===expected.host)) return expected.origin;
    if (!configured && safeHost(host) && loopback(internal.hostname)) {
      const local=new URL(internal.protocol+'//'+host);
      if (loopback(local.hostname) && local.port===internal.port) return local.origin;
    }
    return null;
  } catch { return null; }
}
export function readRequestAllowed(h: Headers, origin: string | null) {
  const from = h.get('origin');
  return !!origin && from === origin && (!h.has('sec-fetch-site') || h.get('sec-fetch-site') === 'same-origin')
    && h.get('dnt') !== '1' && h.get('sec-gpc') !== '1'
    && !/prefetch|prerender/i.test((h.get('purpose') ?? '') + ' ' + (h.get('sec-purpose') ?? ''))
    && !/bot\b|crawler|spider|headless|slurp|preview/i.test(h.get('user-agent') ?? '');
}
type LocalWindow = { token: string; until: number; sent?: boolean };
/** Random tokens never link different articles; values expire and are bounded. */
export function readLocalWindows(raw: string | null, now: number): Record<string, LocalWindow> {
  try {
    const parsed: unknown = JSON.parse(raw ?? '{}');
    if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) return {};
    return Object.fromEntries(Object.entries(parsed).filter(([id, x]) => uuid.test(id) && x && typeof x === 'object'
      && typeof x.token === 'string' && uuid.test(x.token) && Number.isFinite(x.until) && x.until > now && x.until <= now + ARTICLE_WINDOW_MS)
      .sort((a,b) => b[1].until - a[1].until).slice(0,63).map(([id,x]) => [id,{token:x.token,until:x.until,sent:x.sent===true}]));
  } catch { return {}; }
}
