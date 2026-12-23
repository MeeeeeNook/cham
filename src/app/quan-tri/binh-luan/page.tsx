import Link from 'next/link';
import { and, count, desc, eq, gt } from 'drizzle-orm';
import { moderateComment } from '@/actions/community';
import { ActButton } from '@/components/client';
import { Bar, Empty, Pager } from '@/components/ui';
import { comments, db } from '@/db';
import { pageAdmin } from '@/lib/auth';
import { ago } from '@/lib/format';
import { match, one, pageNo, type SP } from '@/lib/query';
export const metadata = { title: 'Bình luận' };
const N = 40;
export default async function Page({ searchParams }: { searchParams: SP }) {
  await pageAdmin();
  const s = await searchParams, q = one(s.q).trim().slice(0, 60), page = pageNo(one(s.trang)), bad = and(gt(comments.flags, 0), eq(comments.hidden, false)), [{ n }] = await db.select({ n: count() }).from(comments).where(bad);
  const loc = one(s.loc) || (n ? 'bao' : 'moi'), rows = await db.query.comments.findMany({ where: and(loc === 'bao' ? bad : loc === 'an' ? eq(comments.hidden, true) : undefined, q ? match(q, [comments.body]) : undefined), orderBy: loc === 'bao' ? [desc(comments.flags), desc(comments.createdAt)] : desc(comments.createdAt), limit: N + 1, offset: (page - 1) * N, with: { user: { columns: { name: true } }, post: { columns: { title: true, slug: true } } } });
  const to = (o: Record<string, string>) => `?${new URLSearchParams(Object.entries({ loc, q, ...o }).filter(([, v]) => v))}`;
  return <main className="page wide"><Bar title="Bình luận" back="/quan-tri/noi-dung" /><div className="stack"><form className="row"><input className="in grow" name="q" defaultValue={q} placeholder="Tìm trong bình luận" aria-label="Tìm bình luận" /><input type="hidden" name="loc" value={loc} /><button className="btn alt">Tìm</button></form><div className="chips">{[['bao', `Bị báo xấu${n ? ` ${n}` : ''}`], ['moi', 'Mới nhất'], ['an', 'Đã ẩn']].map(([k, v]) => <Link key={k} className="chip" href={to({ loc: k })} aria-current={loc === k ? 'true' : undefined}>{v}</Link>)}</div>
    {rows.length ? <div className="list">{rows.slice(0, N).map((c) => <div key={c.id}><span className="grow"><span className="pre">{c.body}</span><span className="small muted" style={{ display: 'block', marginTop: 4 }}>{c.user.name}, {ago(c.createdAt)}, ở bài <Link className="link" href={`/bai/${c.post.slug}#binh-luan`}>{c.post.title}</Link>{c.flags ? `, ${c.flags} người báo xấu` : ''}</span></span><span className="acts">{(c.hidden || c.flags > 0) && <ActButton action={moderateComment} hidden={{ id: c.id, go: 'ok' }} className="btn alt sm">{c.hidden ? 'Hiện lại' : 'Giữ lại'}</ActButton>}{!c.hidden && <ActButton action={moderateComment} hidden={{ id: c.id, go: 'hide' }} className="btn bad sm">Ẩn</ActButton>}</span></div>)}</div> : <Empty title={loc === 'bao' ? 'Không có bình luận nào bị báo xấu' : 'Chưa có gì ở đây'} />}
    <Pager page={page} more={rows.length > N} href={(p) => to({ trang: String(p) })} /></div></main>;
}
