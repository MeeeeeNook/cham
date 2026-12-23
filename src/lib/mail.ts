import 'server-only';
export const mailReady = () => Boolean(process.env.RESEND_API_KEY && process.env.EMAIL_FROM);
export async function sendMail(to: string, subject: string, text: string, opts: { private?: boolean } = {}) {
  if (!mailReady()) return false;
  const r = await fetch('https://api.resend.com/emails', {
    method: 'POST', headers: { Authorization: `Bearer ${process.env.RESEND_API_KEY}`, 'Content-Type': 'application/json' },
    body: JSON.stringify({ from: process.env.EMAIL_FROM, to, subject, text }),
    ...(opts.private ? { signal: AbortSignal.timeout(8000) } : {}),
  }).catch(e => { if (opts.private) return null; throw e; });
  if (!r) return false;
  if (!r.ok && !opts.private) console.error('mail', r.status, await r.text());
  return r.ok;
}
