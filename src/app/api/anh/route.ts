import { db, images } from '@/db';
import { getUser } from '@/lib/auth';
import { L, pick } from '@/lib/fmt';
import { getLang } from '@/lib/lang';
import { hit } from '@/lib/limit';
import { mediaPut } from '@/lib/media';
import { randomUUID } from 'node:crypto';

const MAX = 1_500_000;
function kind(b: Buffer) {
  if (b[0] === 0xff && b[1] === 0xd8 && b[2] === 0xff) return 'image/jpeg';
  if (b.subarray(0, 8).toString('hex') === '89504e470d0a1a0a') return 'image/png';
  if (b.subarray(0, 4).toString() === 'RIFF' && b.subarray(8, 12).toString() === 'WEBP') return 'image/webp';
  return null;
}
const fail = async (error: string, status: number) => Response.json({ error: pick(error, await getLang()) }, { status });
export async function POST(req: Request) {
  if (!['same-origin', null].includes(req.headers.get('sec-fetch-site'))) return fail('Yêu cầu không hợp lệ', 403);
  const user = await getUser();
  if (!user) return fail(L('Bạn cần đăng nhập để tải ảnh.', 'Please sign in to upload photos.'), 401);
  if (user.guest) return fail(L('Bạn đang xem thử nên chưa tải ảnh lên được.', 'You are in preview mode, so uploads are off.'), 403);
  const purpose = req.headers.get('x-cham-image-purpose');
  if (purpose !== null && purpose !== 'claim-evidence' && purpose !== 'report-evidence') return fail(L('Mục đích tải ảnh không hợp lệ.', 'Invalid photo upload purpose.'), 400);
  const claimEvidence = purpose === 'claim-evidence', reportEvidence = purpose === 'report-evidence';
  if (Number(req.headers.get('content-length')) > MAX) return fail(L('Ảnh quá lớn.', 'This photo is too large.'), 413);
  const parts: Uint8Array[] = []; let size = 0;
  for (const rd = req.body?.getReader(); rd; ) { const { done, value } = await rd.read(); if (done) break; size += value.length; if (size > MAX) { await rd.cancel(); break; } parts.push(value); }
  const bytes = Buffer.concat(parts);
  if (size > MAX) return fail(L('Ảnh quá lớn.', 'This photo is too large.'), 413);
  const mime = kind(bytes);
  if (!mime) return fail(L('Chỉ nhận ảnh JPG, PNG hoặc WebP.', 'Only JPG, PNG or WebP photos.'), 415);
  if (!(await hit(`img:${user.id}`, 150, 3600))) return fail(L('Bạn tải quá nhiều ảnh trong một giờ. Nghỉ chút rồi tiếp tục.', 'Too many photos in an hour. Take a short break.'), 429);
  const id = randomUUID();
  if (claimEvidence || reportEvidence) {
    // Receipts and reports may contain personal information. Keep them private from the
    // first write and never mirror them to the ordinary external image store.
    try { await db.insert(images).values({ id, ownerId: user.id, mime, bytes, size: bytes.length, secret: true, claimEvidence, reportEvidence }); }
    catch { return fail(L('Chưa lưu được ảnh bằng chứng riêng tư. Thử lại sau.', 'The private evidence photo could not be saved. Try again.'), 503); }
    return Response.json({ id });
  }
  const outside = await mediaPut(id, bytes, mime); // kho ngoài lỗi thì vẫn giữ ảnh trong cơ sở dữ liệu
  await db.insert(images).values({ id, ownerId: user.id, mime, bytes: outside ? null : bytes, size: bytes.length });
  return Response.json({ id });
}
