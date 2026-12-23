import Link from 'next/link';
import { desc, eq } from 'drizzle-orm';
import { closeReport } from '@/actions/admin';
import { Field, Form, Sheet, Submit } from '@/components/client';
import { Bar, Empty, Kv } from '@/components/ui';
import { db, reports } from '@/db';
import { pageAdmin } from '@/lib/auth';
import { REPORT_REASON, when } from '@/lib/format';
import { showCode } from '@/lib/passport';
import { one, type SP } from '@/lib/query';
export const metadata = { title: 'Báo cáo' };
export default async function Page({ searchParams }: { searchParams: SP }) {
  await pageAdmin();
  const closed = one((await searchParams).loc) === 'xong';
  const rs = await db.query.reports.findMany({ where: eq(reports.status, closed ? 'closed' : 'open'), orderBy: desc(reports.createdAt), limit: 60, with: { workshop: { columns: { id: true, name: true } }, reporter: { columns: { name: true } } } });
  return <main className="page"><Bar title="Báo cáo" back="/quan-tri/them" /><div className="stack"><div className="chips"><Link className="chip" href="?" aria-current={!closed ? 'true' : undefined}>Đang mở</Link><Link className="chip" href="?loc=xong" aria-current={closed ? 'true' : undefined}>Đã xử lý</Link></div>{rs.length ? rs.map((r) => <div key={r.id} className="card stack"><h3>{REPORT_REASON[r.reason as keyof typeof REPORT_REASON]}</h3><p className="pre">{r.detail}</p>{r.imageId && <a href={`/anh/${r.imageId}`}><img src={`/anh/${r.imageId}`} alt="Ảnh kèm báo cáo" style={{ borderRadius: 12, maxHeight: 260 }} /></a>}<Kv rows={[['Hộ chiếu', r.code && <Link key="c" className="link" href={`/p/${r.code}`}>{showCode(r.code)}{r.passportId ? '' : ' (không có)'}</Link>], ['Cơ sở', r.workshop && <Link key="w" className="link" href={`/quan-tri/co-so/${r.workshop.id}`}>{r.workshop.name}</Link>], ['Người báo', [r.reporter?.name, r.contact].filter(Boolean).join(', ') || 'Không để lại liên hệ'], ['Lúc', when(r.createdAt)], ['Kết quả', r.resolution]]} />{!closed && <Sheet title="Đóng báo cáo" trigger="Đã xử lý"><Form action={closeReport} hidden={{ id: r.id }}><Field label="Kết quả, người báo sẽ đọc được" name="resolution" area rows={3} /><Submit>Đóng báo cáo</Submit></Form></Sheet>}</div>) : <Empty title={closed ? 'Chưa xử lý báo cáo nào' : 'Không có báo cáo đang mở'} />}</div></main>;
}
