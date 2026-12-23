import { eq } from 'drizzle-orm';
import { db, images } from '@/db';
import { mediaGet } from '@/lib/media';
import { isId } from '@/lib/util';

export async function GET(_: Request, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const [r] = isId(id) ? await db.select({ mime: images.mime, bytes: images.bytes }).from(images).where(eq(images.id, id)) : [];
  if (!r) return new Response('Không có ảnh', { status: 404 });
  let body: BodyInit | null = r.bytes && new Uint8Array(r.bytes);
  if (!body) { const m = await mediaGet(id).catch(() => null); if (!m?.ok) return new Response('Kho ảnh chưa trả lời', { status: 502 }); body = m.body; }
  return new Response(body, { headers: { 'Content-Type': r.mime, 'Cache-Control': 'public, max-age=31536000, s-maxage=31536000, immutable', 'Content-Security-Policy': "default-src 'none'" } });
}
