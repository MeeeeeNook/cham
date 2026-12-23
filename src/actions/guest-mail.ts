'use server';
import { clientIp } from '@/lib/auth';
import { confirmGuestMail, readGuestReply, stopGuestMail } from '@/lib/guest-mail';
import { guestTokenValid } from '@/lib/guest-mail-policy';
import { hit } from '@/lib/limit';
import { sha } from '@/lib/util';

export async function guestMailAction(mode: string, token: string): Promise<{ ok: boolean; reply?: string }> {
  // Do not use generic action logger: provider and query errors can include private data.
  try {
    if (!guestTokenValid(token) || !(await hit(`guest-mail-access:${sha(await clientIp())}`, 30, 3600))) return { ok: false };
    if (mode === 'confirm') return { ok: await confirmGuestMail(token) };
    if (mode === 'stop') return { ok: await stopGuestMail(token) };
    if (mode === 'read') {
      const reply = await readGuestReply(token);
      return reply === null ? { ok: false } : { ok: true, reply };
    }
  } catch { /* never log contact, token or provider body */ }
  return { ok: false };
}
