import Link from 'next/link';
import { and, count, desc, eq, inArray } from 'drizzle-orm';
import { Icon } from '@/components/icon';
import { Bar, byline, Empty, Pager, statusKind, Thumb } from '@/components/ui';
import { db, posts, users, workshops } from '@/db';
import { pageAdmin } from '@/lib/auth';
import { day, num } from '@/lib/format';
import { isKind, KINDS, POST_STATUS } from '@/lib/posts';
import { has, match, one, pageNo, type SP } from '@/lib/query';
import { postWith } from '@/lib/shop';
export const metadata = { title: 'Bài viết' };
const N = 30;
export default async function Page({ searchParams }: { searchParams: SP }) {
  await pageAdmin();
  const s = await searchParams, q = one(s.q).slice(0, 60), loai = one(s.loai), page = pageNo(one(s.trang)), by = await db.select({ s: posts.status, n: count() }).from(posts).groupBy(posts.status), n = Object.fromEntries(by.map((x) => [x.s, x.n]));
  const loc = one(s.loc) || (n.pending ? 'pending' : 'published'), st = loc in POST_STATUS ? (loc as keyof typeof POST_STATUS) : null;
  const rows = await db.query.posts.findMany({ where: and(st ? eq(posts.status, st) : undefined, isKind(loai) ? eq(posts.kind, loai) : undefined, q ? match(q, [posts.title, posts.titleEn, posts.excerpt], (w) => [inArray(posts.workshopId, db.select({ id: workshops.id }).from(workshops).where(has(workshops.name, w))), inArray(posts.authorId, db.select({ id: users.id }).from(users).where(has(users.name, w)))]) : undefined), orderBy: desc(posts.updatedAt), limit: N + 1, offset: (page - 1) * N, with: postWith });
  const to = (o: Record<string, string>) => `?${new URLSearchParams(Object.entries({ loc, loai, q, ...o }).filter(([, v]) => v))}`;
  return <main className="page wide"><Bar title="Bài viết"><Link className="btn alt sm" href="/quan-tri/binh-luan">Bình luận</Link><Link className="btn sm" href="/quan-tri/noi-dung/moi"><Icon n="plus" s={18} />Viết bài của CHẠM</Link></Bar><div className="stack"><div className="tools"><form className="row"><input className="in grow" name="q" defaultValue={q} placeholder="Tiêu đề, người viết, tên xưởng" aria-label="Tìm bài" /><input type="hidden" name="loc" value={loc} />{loai && <input type="hidden" name="loai" value={loai} />}<button className="btn alt">Tìm</button></form><div className="chips">{Object.entries(POST_STATUS).map(([k, v]) => <Link key={k} className="chip" href={to({ loc: k })} aria-current={loc === k ? 'true' : undefined}>{v[0]}{n[k] ? ` ${n[k]}` : ''}</Link>)}</div></div>
    <div className="chips"><Link className="chip" href={to({ loai: '' })} aria-current={!loai ? 'true' : undefined}>Mọi loại</Link>{Object.entries(KINDS).map(([k, v]) => <Link key={k} className="chip" href={to({ loai: k })} aria-current={loai === k ? 'true' : undefined}>{v[0]}</Link>)}</div>
    <p className="small muted">Lượt mở đủ điều kiện là ước tính, không phải số người đọc. Số truy cập cũ có thể gồm lượt thử/robot và không dùng xếp hạng.</p>{rows.length ? <div className="panel flat"><div className="tb" style={{ '--c': 'minmax(0,1fr) 120px 160px 90px 80px 110px' } as React.CSSProperties}><div className="th"><span>Tiêu đề</span><span>Loại</span><span>Người viết</span><span>Tiếng Anh</span><span className="r">Lượt mở đủ điều kiện</span><span className="r">Sửa lúc</span></div>{rows.slice(0, N).map((p) => <Link key={p.id} href={`/quan-tri/noi-dung/${p.id}`}><span className="row"><Thumb id={p.coverId} craft={p.craft || 'khac'} /><b className="b">{p.title}{p.featured ? ' (ghim)' : ''}</b></span><span className="muted">{KINDS[p.kind][0]}</span><span className="dt">{byline(p)}</span><span className="dt">{p.bodyEn ? 'Có' : 'Chưa'}</span><span className="r num" data-l="Lượt mở đủ điều kiện">{p.demo || p.workshop?.demo ? 'Minh họa' : num(p.qualifiedEngagedViews)}<small className="muted" style={{display:"block"}}>{p.demo || p.workshop?.demo ? 'Không tính lượt mở' : `Từ ${day(p.engagementSince)}`}{p.views>0 && <><br/>Cũ: {num(p.views)}</>}</small></span><span className="r dt muted">{day(p.updatedAt)}</span></Link>)}</div></div> : <Empty title="Không có bài nào" />}<Pager page={page} more={rows.length > N} href={(p) => to({ trang: String(p) })} /></div></main>;
}
