/** Only a canonical, explicitly configured HTTPS origin may appear in email links. */
export function guestMailOrigin(env: Record<string, string | undefined>) {
  if (env.CHAM_GUEST_REPLY_MAIL !== '1' || !env.RESEND_API_KEY || !env.EMAIL_FROM || !env.SITE_URL) return null;
  try {
    const url = new URL(env.SITE_URL);
    if (url.protocol !== 'https:' || url.username || url.password || url.search || url.hash || url.pathname !== '/' || url.port) return null;
    return url.origin;
  } catch { return null; }
}
export function guestEmail(value: string) {
  // A single ordinary mailbox only. Never accept display names, mailing lists or header controls.
  if (value.length > 120 || !/^[a-z0-9!#$%&'*+\/=?^_`{|}~.-]+@[a-z0-9-]+(?:\.[a-z0-9-]+)+$/i.test(value)) return null;
  const [local, domain] = value.split('@');
  if (local.length > 64 || local.startsWith('.') || local.endsWith('.') || local.includes('..') ||
      domain.split('.').some(x => x.length > 63 || x.startsWith('-') || x.endsWith('-'))) return null;
  return local + '@' + domain.toLowerCase();
}
export const guestTokenValid = (x: unknown): x is string => typeof x === 'string' && /^[A-Za-z0-9_-]{43}$/.test(x);
export const guestMailLink = (origin: string, kind: 'confirm' | 'stop' | 'read', token: string) =>
  `${origin}/tra-loi-khach#${kind}=${token}`;
