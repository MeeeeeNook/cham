import { and, eq } from 'drizzle-orm';
import { batches, db } from '@/db';
import { getUser } from '@/lib/auth';
import { members, workshops } from '@/db';
import { siteUrl } from '@/lib/passport';
import { isId } from '@/lib/util';
// Ô bắt đầu bằng = + - @ có thể bị Excel hiểu là công thức.
const cell = (v: unknown) => { const s = String(v ?? ''); return `"${(/^[=+\-@\t]/.test(s) ? "'" + s : s).replace(/"/g, '""')}"`; };
export async function GET(_: Request, { params }: { params: Promise<{ slug: string; id: string }> }) {
  const { slug, id } = await params, u = await getUser();
  const [w] = u ? await db.select({ id: workshops.id }).from(workshops).innerJoin(members, and(eq(members.workshopId, workshops.id), eq(members.userId, u.id))).where(eq(workshops.slug, slug)) : [];
  const x = w && isId(id) ? await db.query.batches.findFirst({ where: and(eq(batches.id, id), eq(batches.workshopId, w.id)), with: { passports: { orderBy: (p, { asc }) => asc(p.serial) } } }) : null;
  if (!x) return new Response('Không tìm thấy', { status: 404 });
  const base = await siteUrl();
  const rows = [['Số', 'Sản phẩm', 'Mã hộ chiếu', 'Mã sở hữu', 'Đường dẫn QR', 'Ngày làm xong'], ...x.passports.map((p) => [p.serial, p.snapshot.product.name, p.code, u!.guest ? '••••••' : p.claimCode, `${base}/p/${p.code}`, p.snapshot.madeOn])];
  return new Response('\ufeff' + rows.map((r) => r.map(cell).join(',')).join('\r\n'), { headers: { 'Content-Type': 'text/csv; charset=utf-8', 'Content-Disposition': `attachment; filename="cham-lo-${id.slice(0, 8)}.csv"`, 'Cache-Control': 'no-store' } });
}
