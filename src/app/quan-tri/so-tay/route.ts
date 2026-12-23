import { readFile } from 'node:fs/promises';
import { join } from 'node:path';
import { getUser } from '@/lib/auth';
export async function GET() {
  if ((await getUser())?.role !== 'admin') return new Response('Không có trang này', { status: 404 });
  const pdf = await readFile(join(process.cwd(), 'docs', 'so-tay-van-hanh.pdf'));
  return new Response(new Uint8Array(pdf), { headers: { 'Content-Type': 'application/pdf', 'Content-Disposition': 'inline; filename="CHAM so tay van hanh.pdf"', 'Cache-Control': 'private, no-store' } });
}
