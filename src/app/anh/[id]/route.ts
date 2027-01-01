import { and, eq, or } from 'drizzle-orm';
import { claimRequests, db, images, members } from '@/db';
import { getUser } from '@/lib/auth';
import { mediaGet } from '@/lib/media';
import { isId } from '@/lib/util';

/** Ảnh hóa đơn và ảnh báo cáo: người gửi, người của xưởng nhận yêu cầu, quản trị viên. */
async function mayOpen(id: string, ownerId: string | null) {
  const u = await getUser();
  if (!u || u.guest) return false;
  if (u.id === ownerId || u.role === 'admin') return true;
  const [r] = await db.select({ id: claimRequests.id }).from(claimRequests).innerJoin(members, and(eq(members.workshopId, claimRequests.workshopId), eq(members.userId, u.id))).where(or(eq(claimRequests.imageId, id))).limit(1);
  return !!r;
}
/** Ảnh nhỏ cho danh sách: 160 điểm, nhẹ hơn khoảng mười lần. Thu không được thì đưa ảnh gốc. */
async function small(b: BodyInit) {
  try {
    const raw = Buffer.from(await new Response(b).arrayBuffer());
    const { default: sharp } = await import('sharp');
    return await sharp(raw).rotate().resize(160, 160, { fit: 'cover', withoutEnlargement: true }).webp({ quality: 78 }).toBuffer().then((x) => ({ body: new Uint8Array(x), mime: 'image/webp' }), () => ({ body: new Uint8Array(raw), mime: '' }));
  } catch { return null; }
}
export async function GET(req: Request, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const [r] = isId(id) ? await db.select({ mime: images.mime, bytes: images.bytes, secret: images.secret, ownerId: images.ownerId }).from(images).where(eq(images.id, id)) : [];
  if (!r || (r.secret && !(await mayOpen(id, r.ownerId)))) return new Response('Không có ảnh', { status: 404, headers: { 'Cache-Control': 'no-store' } });
  let body: BodyInit | null = r.bytes && new Uint8Array(r.bytes);
  if (!body) { const m = await mediaGet(id).catch(() => null); if (!m?.ok) return new Response('Kho ảnh chưa trả lời', { status: 502 }); body = m.body; }
  let mime = r.mime;
  if (!r.secret && new URL(req.url).searchParams.get('w') === '160') { const x = body ? await small(body) : null; if (!x) return new Response('Chưa thu được ảnh', { status: 502 }); body = x.body; mime = x.mime || r.mime; }
  return new Response(body, { headers: { 'Content-Type': mime, 'Cache-Control': r.secret ? 'private, no-store' : 'public, max-age=31536000, s-maxage=31536000, immutable', 'Content-Security-Policy': "default-src 'none'" } });
}
