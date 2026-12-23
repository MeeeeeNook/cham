import Link from 'next/link';
import { closeReport } from '@/actions/admin';
import { Field, Form, Sheet, Submit } from '@/components/client';
import { Bar, Empty, Kv, Pager } from '@/components/ui';
import { pageAdmin } from '@/lib/auth';
import { REPORT_REASON, num, when } from '@/lib/format';
import { showCode } from '@/lib/passport';
import { one, type SP } from '@/lib/query';
import { loadAdminReports, reportFilter, reportHref } from '@/lib/admin-queue';
export const metadata = { title: 'Báo cáo' };
export default async function Page({ searchParams }: { searchParams: SP }) {
  await pageAdmin();
  const s = await searchParams, filter = reportFilter(one(s.loc));
  const { counts, page, pages, rows: rs, total } = await loadAdminReports(filter, one(s.trang));
  return <main className="page"><Bar title="Báo cáo" back="/quan-tri/them" /><div className="stack"><nav className="chips" aria-label="Lọc báo cáo">{([['open', 'Đang mở'], ['closed', 'Đã xử lý'], ['all', 'Tất cả']] as const).map(([k, label]) => <Link key={k} className="chip" href={reportHref(k)} aria-current={k === filter ? 'true' : undefined}>{label} {num(counts[k])}</Link>)}</nav><p className="small muted">Trang {num(page)}/{num(pages)} · {num(total)} báo cáo · {filter === 'open' ? 'Gửi cũ nhất trước' : 'Gửi mới nhất trước'}</p>{rs.length ? rs.map((r) => <div key={r.id} className="card stack" data-report-id={r.id}><div className="row"><h3 className="grow">{REPORT_REASON[r.reason as keyof typeof REPORT_REASON] ?? 'Báo cáo khác'}</h3><span className={`tag ${r.status === 'closed' ? 'ok' : 'warn'}`}>{r.status === 'closed' ? 'Đã xử lý' : 'Đang mở'}</span></div><p className="pre">{r.detail}</p>{r.imageId && <a href={`/anh/${r.imageId}`}><img src={`/anh/${r.imageId}`} alt="Ảnh kèm báo cáo" style={{ borderRadius: 12, maxHeight: 260 }} /></a>}<Kv rows={[['Hộ chiếu', r.code && <Link key="c" className="link" href={`/p/${r.code}`}>{showCode(r.code)}{r.passportId ? '' : ' (không có)'}</Link>], ['Xưởng', r.workshop && <Link key="w" className="link" href={`/quan-tri/co-so/${r.workshop.id}`}>{r.workshop.name}</Link>], ['Người báo', [r.reporter?.name, r.contact].filter(Boolean).join(', ') || 'Không để lại liên hệ'], ['Lúc', when(r.createdAt)], ['Kết quả', r.resolution]]} />{r.status === 'open' && <Sheet title="Đóng báo cáo" trigger="Đã xử lý"><Form action={closeReport} hidden={{ id: r.id }}><Field label="Kết quả, người báo sẽ đọc được" name="resolution" area rows={3} /><Submit>Đóng báo cáo</Submit></Form></Sheet>}</div>) : <Empty title={filter === 'closed' ? 'Chưa xử lý báo cáo nào' : filter === 'open' ? 'Không có báo cáo đang mở' : 'Chưa có báo cáo nào'} />}<Pager page={page} more={page < pages} href={p => reportHref(filter, p)} /></div></main>;
}
