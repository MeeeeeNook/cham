/** Parse a CHẠM scan without trusting URLs from arbitrary domains. The server
 * still verifies the passport, ownership proof, NFC signature and link token. */
const CODE = /^(?:[A-Za-z0-9]{10}|[A-Za-z0-9]{5}-[A-Za-z0-9]{5})$/;
const PROOF = /^\d{1,12}\.[A-Za-z0-9_-]{22}$/;
const TOKEN = /^[A-Za-z0-9_-]{43}$/;
const local = (host: string) => host === 'localhost' || host === '127.0.0.1' || host === '[::1]';

function safeOrigin(raw: string): string | null {
  try {
    const u = new URL(raw);
    if (u.username || u.password || u.pathname !== '/' || u.search || u.hash) return null;
    if (u.protocol !== 'https:' && !(u.protocol === 'http:' && local(u.hostname))) return null;
    return u.origin;
  } catch { return null; }
}
const only = (p: URLSearchParams, keys: readonly string[]) =>
  [...p.keys()].every(k => keys.includes(k) && p.getAll(k).length === 1);
const canonical = (code: string) => code.toUpperCase().replace('-', '');

export function scanRoute(text: string, allowedOrigins: readonly string[]): string | null {
  const input = text.trim();
  if (CODE.test(input)) return `/p/${canonical(input)}`;
  // Disallow parser normalisation of control characters or backslash separators.
  if (!/^https?:\/\//i.test(input) || /[\u0000-\u0020\u007f\\]/.test(input)) return null;
  try {
    const url = new URL(input);
    const allowed = new Set(allowedOrigins.map(safeOrigin).filter(Boolean));
    if (!allowed.has(url.origin) || url.username || url.password || url.hash) return null;
    const code = /^\/p\/([A-Za-z0-9-]+)$/.exec(url.pathname);
    if (code && CODE.test(code[1])) {
      if (!only(url.searchParams, ['chu', 'lang'])) return null;
      const chu = url.searchParams.get('chu'), lang = url.searchParams.get('lang');
      if (chu !== null && !PROOF.test(chu)) return null;
      if (lang !== null && lang !== 'vi' && lang !== 'en') return null;
      const q = new URLSearchParams();
      if (chu) q.set('chu', chu);
      if (lang) q.set('lang', lang);
      return `/p/${canonical(code[1])}${q.size ? '?' + q.toString() : ''}`;
    }
    if (url.pathname === '/t') {
      if (!only(url.searchParams, ['e', 'm'])) return null;
      const e = url.searchParams.get('e') ?? '', m = url.searchParams.get('m') ?? '';
      if (!/^[0-9a-f]{32}$/i.test(e) || !/^[0-9a-f]{16}$/i.test(m)) return null;
      return `/t?e=${e}&m=${m}`;
    }
    const invitation = /^\/(?:nhan-qua|xuong\/moi)\/([A-Za-z0-9_-]+)$/.exec(url.pathname);
    if (invitation && TOKEN.test(invitation[1]) && !url.search) return url.pathname;
    return null;
  } catch { return null; }
}
