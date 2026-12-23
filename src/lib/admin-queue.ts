import 'server-only';
import { and, asc, count, desc, eq, gt, isNotNull, sql } from 'drizzle-orm';
import { comments, db, posts, products, reports, subscriptions, workshops } from '@/db';
import { REPORT_REASON } from './format';

const PREVIEW = 12, EDIT_PREVIEW = 3;
const total = sql<number>`(count(*) over ())::int`;
type QueueRow = { id: string; name: string; at: Date | null; total: number };
type Job = { key: string; what: string; name: string; at: Date | null; href: string };
type QueueCategory = { key: string; what: string; count: number; href: string };

/** Each queue count covers all unresolved rows; preview sampling never reduces the count. */
export async function loadAdminQueue() {
  const [ws, ed, ps, bs, gs, rs, cs] = await Promise.all([
    db.select({ id: workshops.id, name: workshops.name, at: workshops.createdAt, total }).from(workshops)
      .where(eq(workshops.status, 'pending')).orderBy(asc(workshops.createdAt), asc(workshops.id)).limit(PREVIEW),
    // The pending JSON has no submitted timestamp. A workshop's creation time is not the edit's age.
    db.select({ id: workshops.id, name: workshops.name, total }).from(workshops)
      .where(isNotNull(workshops.pending)).orderBy(asc(workshops.name), asc(workshops.id)).limit(EDIT_PREVIEW),
    db.select({ id: products.id, name: products.name, at: products.submittedAt, up: products.updatedAt, total }).from(products)
      .where(eq(products.status, 'pending')).orderBy(asc(sql`coalesce(${products.submittedAt}, ${products.updatedAt})`), asc(products.id)).limit(PREVIEW),
    db.select({ id: posts.id, name: posts.title, at: posts.updatedAt, total }).from(posts)
      .where(eq(posts.status, 'pending')).orderBy(asc(posts.updatedAt), asc(posts.id)).limit(PREVIEW),
    db.select({ id: subscriptions.id, name: workshops.name, at: subscriptions.createdAt, total }).from(subscriptions)
      .innerJoin(workshops, eq(workshops.id, subscriptions.workshopId)).where(eq(subscriptions.status, 'pending')).orderBy(asc(subscriptions.createdAt), asc(subscriptions.id)).limit(PREVIEW),
    db.select({ id: reports.id, name: reports.reason, at: reports.createdAt, total }).from(reports)
      .where(eq(reports.status, 'open')).orderBy(asc(reports.createdAt), asc(reports.id)).limit(PREVIEW),
    db.select({ id: comments.id, name: comments.body, at: comments.createdAt, total }).from(comments)
      .where(and(gt(comments.flags, 0), eq(comments.hidden, false))).orderBy(asc(comments.createdAt), asc(comments.id)).limit(PREVIEW),
  ]);
  const categories: QueueCategory[] = [], jobs: Job[] = [];
  function add(key: string, what: string, href: string, rows: QueueRow[], itemHref?: (id: string) => string) {
    categories.push({ key, what, href, count: rows[0]?.total ?? 0 });
    jobs.push(...rows.map((r) => ({ key: key + ':' + r.id, what, name: r.name, at: r.at, href: itemHref?.(r.id) ?? href })));
  }
  add('shops', 'Gọi xác minh xưởng', '/quan-tri/co-so?loc=pending', ws, id => `/quan-tri/co-so/${id}`);
  add('edits', 'Đọc phần xưởng vừa sửa', '/quan-tri/co-so?loc=sua', ed.map(r => ({ ...r, at: null })), id => `/quan-tri/co-so/${id}`);
  add('products', 'Duyệt sản phẩm', '/quan-tri/san-pham', ps.map(r => ({ ...r, at: r.at ?? r.up })), id => `/quan-tri/san-pham/${id}`);
  add('posts', 'Duyệt bài viết', '/quan-tri/noi-dung?loc=pending', bs, id => `/quan-tri/noi-dung/${id}`);
  add('plans', 'Xem tiền gói đã vào chưa', '/quan-tri/goi', gs);
  add('reports', 'Xem báo cáo', '/quan-tri/bao-cao', rs.map(r => ({ ...r, name: REPORT_REASON[r.name as keyof typeof REPORT_REASON] ?? 'Báo cáo khác' })));
  add('comments', 'Bình luận bị báo xấu', '/quan-tri/binh-luan?loc=bao', cs.map(r => ({ ...r, name: r.name.slice(0, 60) })));
  const timed = jobs.filter(j => j.at !== null).sort((a,b) => +a.at! - +b.at! || a.key.localeCompare(b.key)).slice(0, PREVIEW);
  const undated = jobs.filter(j => j.at === null);
  return { categories, timed, undated, timedTotal: categories.filter(c => c.key !== 'edits').reduce((sum,c) => sum + c.count, 0) };
}

export const REPORTS_PER_PAGE = 30;
export type ReportFilter = 'open' | 'closed' | 'all';
export const reportFilter = (loc: string): ReportFilter => loc === 'xong' ? 'closed' : loc === 'tat-ca' ? 'all' : 'open';
export function reportHref(filter: ReportFilter, page = 1) {
  const params = new URLSearchParams();
  if (filter !== 'open') params.set('loc', filter === 'closed' ? 'xong' : 'tat-ca');
  if (page > 1) params.set('trang', String(page));
  return '/quan-tri/bao-cao' + (params.size ? '?' + params : '');
}
export async function loadAdminReports(filter: ReportFilter, requestedPage: string) {
  const grouped = await db.select({ status: reports.status, n: count() }).from(reports).groupBy(reports.status);
  const counts = { open: 0, closed: 0, all: 0 };
  for (const r of grouped) {
    counts[r.status] = r.n;
    counts.all += r.n;
  }
  const n = counts[filter], pages = Math.max(1, Math.ceil(n / REPORTS_PER_PAGE)), parsed = Number(requestedPage);
  const page = Number.isFinite(parsed) ? Math.min(pages, Math.max(1, Math.floor(parsed))) : 1;
  // No closure timestamp in this table. History is sorted by time sent, not by processing time.
  const orderBy = filter === 'open' ? [asc(reports.createdAt), asc(reports.id)] : [desc(reports.createdAt), desc(reports.id)];
  const rows = await db.query.reports.findMany({
    where: filter === 'all' ? undefined : eq(reports.status, filter), orderBy,
    limit: REPORTS_PER_PAGE, offset: (page - 1) * REPORTS_PER_PAGE,
    with: { workshop: { columns: { id: true, name: true } }, reporter: { columns: { name: true } } },
  });
  return { counts, page, pages, rows, total: n };
}
