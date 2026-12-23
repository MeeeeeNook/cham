import 'server-only';
import { createHmac } from 'node:crypto';

/** Kho ảnh ngoài: một Worker nhỏ đứng trước Cloudflare R2 (mã nguồn ở cloudflare/media). Không đặt thì ảnh nằm trong Postgres. */
const base = () => process.env.MEDIA_URL?.replace(/\/$/, '');
export const mediaReady = () => Boolean(base() && process.env.MEDIA_SECRET);
export async function mediaPut(id: string, bytes: Buffer, mime: string) {
  if (!mediaReady()) return false;
  const exp = Math.floor(Date.now() / 1000) + 60;
  const sig = createHmac('sha256', process.env.MEDIA_SECRET!).update(`PUT|${id}|${mime}|${exp}`).digest('hex');
  const r = await fetch(`${base()}/${id}`, { method: 'PUT', body: new Uint8Array(bytes), headers: { 'Content-Type': mime, 'X-Expires': String(exp), 'X-Signature': sig }, signal: AbortSignal.timeout(15_000) }).catch((e) => { console.error('media', e.message); return null; });
  if (!r?.ok) { console.error('media', r?.status); return false; }
  return true;
}
export const mediaGet = (id: string) => fetch(`${base()}/${id}`, { signal: AbortSignal.timeout(15_000) });
