import { eq } from 'drizzle-orm';
import { db, images } from '@/db';
import { mayOpenClaimEvidence } from '@/lib/claim-workflow';
import { getUser } from '@/lib/auth';
import { isRealAdmin } from '@/lib/admin-role';
import { mediaGet } from '@/lib/media';
import { isId } from '@/lib/util';

/** Ảnh hóa đơn và ảnh báo cáo: người gửi, người của xưởng nhận yêu cầu, quản trị viên. */
async function mayOpen(id: string, ownerId: string | null, reportEvidence: boolean) {
  const u = await getUser();
  if (!u || u.guest) return false;
  if (u.id === ownerId || isRealAdmin(u)) return true;
  return !reportEvidence && mayOpenClaimEvidence(id,ownerId,u.id);
}
export async function GET(_: Request, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const [r] = isId(id) ? await db.select({ mime: images.mime, bytes: images.bytes, secret: images.secret, reportEvidence: images.reportEvidence, ownerId: images.ownerId }).from(images).where(eq(images.id, id)) : [];
  if (!r || ((r.secret || r.reportEvidence) && !(await mayOpen(id, r.ownerId, r.reportEvidence)))) return new Response('Không có ảnh', { status: 404, headers: { 'Cache-Control': 'no-store' } });
  let body: BodyInit | null = r.bytes && new Uint8Array(r.bytes);
  if (!body && r.reportEvidence) return new Response('Không có ảnh', { status: 404, headers: { 'Cache-Control': 'no-store' } });
  if (!body) { const m = await mediaGet(id).catch(() => null); if (!m?.ok) return new Response('Kho ảnh chưa trả lời', { status: 502 }); body = m.body; }
  return new Response(body, { headers: { 'Content-Type': r.mime, 'Cache-Control': (r.secret || r.reportEvidence) ? 'private, no-store' : 'public, max-age=31536000, s-maxage=31536000, immutable', 'Content-Security-Policy': "default-src 'none'" } });
}
