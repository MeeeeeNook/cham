import 'server-only';
export const mailReady = () => Boolean(process.env.RESEND_API_KEY && process.env.EMAIL_FROM);
export async function sendMail(to: string, subject: string, text: string) {
  if (!mailReady()) return false;
  const r = await fetch('https://api.resend.com/emails', {
    method: 'POST', headers: { Authorization: `Bearer ${process.env.RESEND_API_KEY}`, 'Content-Type': 'application/json' },
    body: JSON.stringify({ from: process.env.EMAIL_FROM, to, subject, text }),
  });
  if (!r.ok) console.error('mail', r.status, await r.text());
  return r.ok;
}
