import { nhip } from '@/lib/nhip';
export const dynamic = 'force-dynamic';
/** Vercel gọi mỗi ngày một lần. Tự giữ khoảng cách ba giờ nên gọi nhiều cũng không thêm gì. */
export async function GET() {
  return Response.json({ them: await nhip() }, { headers: { 'Cache-Control': 'no-store' } });
}
