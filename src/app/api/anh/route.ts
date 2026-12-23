import { db, images } from '@/db';
import { getUser } from '@/lib/auth';
import { hit } from '@/lib/limit';

const MAX = 1_500_000;
function kind(b: Buffer) {
  if (b[0] === 0xff && b[1] === 0xd8 && b[2] === 0xff) return 'image/jpeg';
  if (b.subarray(0, 8).toString('hex') === '89504e470d0a1a0a') return 'image/png';
  if (b.subarray(0, 4).toString() === 'RIFF' && b.subarray(8, 12).toString() === 'WEBP') return 'image/webp';
  return null;
}
const fail = (error: string, status: number) => Response.json({ error }, { status });
export async function POST(req: Request) {
  if (!['same-origin', null].includes(req.headers.get('sec-fetch-site'))) return fail('Yêu cầu không hợp lệ', 403);
  const user = await getUser();
  if (!user) return fail('Bạn cần đăng nhập để tải ảnh.', 401);
  if (Number(req.headers.get('content-length')) > MAX) return fail('Ảnh quá lớn.', 413);
  const bytes = Buffer.from(await req.arrayBuffer());
  if (bytes.length > MAX) return fail('Ảnh quá lớn.', 413);
  const mime = kind(bytes);
  if (!mime) return fail('Chỉ nhận ảnh JPG, PNG hoặc WebP.', 415);
  if (!(await hit(`img:${user.id}`, 150, 3600))) return fail('Bạn tải quá nhiều ảnh trong một giờ. Nghỉ chút rồi tiếp tục.', 429);
  const [r] = await db.insert(images).values({ ownerId: user.id, mime, bytes, size: bytes.length }).returning({ id: images.id });
  return Response.json({ id: r.id });
}
