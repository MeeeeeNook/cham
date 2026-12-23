import Link from 'next/link';
import { desc } from 'drizzle-orm';
import { Bar, Empty, Pager } from '@/components/ui';
import { audits, db } from '@/db';
import { pageAdmin } from '@/lib/auth';
import { when } from '@/lib/format';
import { match, one, pageNo, type SP } from '@/lib/query';
export const metadata = { title: 'Nhật ký' };
const N = 50;
export default async function Page({ searchParams }: { searchParams: SP }) {
  await pageAdmin();
  const s = await searchParams, q = one(s.q).trim().slice(0, 60), page = pageNo(one(s.trang));
  const rows = await db.query.audits.findMany({ where: q ? match(q, [audits.action, audits.target, audits.detail]) : undefined, orderBy: desc(audits.createdAt), limit: N + 1, offset: (page - 1) * N, with: { actor: { columns: { name: true } } } });
  return <main className="page wide"><Bar title="Nhật ký" back="/quan-tri/them" /><div className="stack"><p className="muted">Ai trong nhóm đã duyệt, trả lại, khóa hay gỡ gì. Không ai sửa hay xóa được dòng nào ở đây.</p><form className="row"><input className="in grow" name="q" defaultValue={q} placeholder="Tên xưởng, sản phẩm, việc đã làm" aria-label="Tìm trong nhật ký" /><button className="btn alt">Tìm</button></form>
    {rows.length ? <div className="list">{rows.slice(0, N).map((r) => { const c = <span className="grow"><b className="b">{r.action}{r.target ? `: ${r.target}` : ''}</b><span className="small muted" style={{ display: 'block' }}>{r.actor?.name ?? 'Tài khoản đã xóa'}, {when(r.createdAt)}</span>{r.detail && <span className="small pre" style={{ display: 'block' }}>{r.detail}</span>}</span>; return r.href ? <Link key={r.id} href={r.href}>{c}</Link> : <div key={r.id}>{c}</div>; })}</div> : <Empty title={q ? 'Không tìm thấy' : 'Chưa có việc nào được ghi'} />}
    <Pager page={page} more={rows.length > N} href={(p) => `?${new URLSearchParams({ ...(q ? { q } : {}), trang: String(p) })}`} /></div></main>;
}
