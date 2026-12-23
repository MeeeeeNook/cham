import Link from 'next/link';
import { and, count, desc, eq, ilike } from 'drizzle-orm';
import { Bar, Empty, Pager, statusKind } from '@/components/ui';
import { db, workshops } from '@/db';
import { pageAdmin } from '@/lib/auth';
import { ago, craftName, WORKSHOP_STATUS } from '@/lib/format';
import { like, one, pageNo, type SP } from '@/lib/query';
export const metadata = { title: 'Cơ sở' };
const N = 30;
export default async function Page({ searchParams }: { searchParams: SP }) {
  await pageAdmin();
  const s = await searchParams, q = one(s.q).slice(0, 60), page = pageNo(one(s.trang)), st = one(s.loc) in WORKSHOP_STATUS ? (one(s.loc) as keyof typeof WORKSHOP_STATUS) : null;
  const [rows, by] = await Promise.all([db.query.workshops.findMany({ where: and(st ? eq(workshops.status, st) : undefined, q ? ilike(workshops.name, like(q)) : undefined), orderBy: desc(workshops.createdAt), limit: N + 1, offset: (page - 1) * N }), db.select({ s: workshops.status, n: count() }).from(workshops).groupBy(workshops.status)]);
  const n = Object.fromEntries(by.map((x) => [x.s, x.n]));
  return <main className="page"><Bar title="Cơ sở" /><div className="stack"><form className="row"><input className="in grow" name="q" defaultValue={q} placeholder="Tìm theo tên" aria-label="Tìm cơ sở" /><button className="btn alt">Tìm</button></form><div className="chips"><Link className="chip" href="?" aria-current={!st ? 'true' : undefined}>Tất cả</Link>{Object.entries(WORKSHOP_STATUS).map(([k, v]) => <Link key={k} className="chip" href={`?loc=${k}`} aria-current={st === k ? 'true' : undefined}>{v}{n[k] ? ` ${n[k]}` : ''}</Link>)}</div>
    {rows.length ? <div className="list">{rows.slice(0, N).map((w) => <Link key={w.id} href={`/quan-tri/co-so/${w.id}`}><span className="grow"><b className="b">{w.name}{w.demo ? ' (mẫu)' : ''}</b><span className="small muted" style={{ display: 'block' }}>{craftName(w.craft)}, {w.province}, {ago(w.createdAt)}</span></span><span className={`tag ${statusKind(w.status)}`}>{WORKSHOP_STATUS[w.status]}</span></Link>)}</div> : <Empty title="Không có cơ sở nào" />}<Pager page={page} more={rows.length > N} href={(p) => `?${new URLSearchParams({ ...(st ? { loc: st } : {}), ...(q ? { q } : {}), trang: String(p) })}`} /></div></main>;
}
