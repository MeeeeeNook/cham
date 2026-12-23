import Link from 'next/link';
import { desc, eq } from 'drizzle-orm';
import { Icon } from '@/components/icon';
import { Bar, Empty, statusKind, Thumb } from '@/components/ui';
import { db, posts } from '@/db';
import { pageWorkshop } from '@/lib/auth';
import { getF, metaT } from '@/lib/lang';

import { kindName, POST_STATUS } from '@/lib/posts';
export const generateMetadata = metaT('Bài viết');
export default async function Page({ params }: { params: Promise<{ slug: string }> }) {
  const { T, num, day } = await getF();
  const f = await getF(), { workshop: w } = await pageWorkshop((await params).slug), b = `/xuong/${w.slug}/bai-viet`, ps = await db.select().from(posts).where(eq(posts.workshopId, w.id)).orderBy(desc(posts.updatedAt)).limit(100);
  return <main className="page wide"><Bar title={T("Bài viết")}><Link className="btn sm" href={`${b}/moi`}><Icon n="plus" s={18} />{T("Viết bài")}</Link></Bar><div className="stack"><p className="muted">{T("Bài của xưởng hiện ở trang Khám phá và trên trang của xưởng. Kể một mẻ lò, một kiểu hoa văn, cách giữ đồ cho bền.")}</p>
    <p className="small muted">{f.t("Lượt mở đủ điều kiện là ước tính mở bài ở chế độ hiển thị, không phải số người đọc. Số truy cập cũ có thể gồm lượt thử và robot.", "Qualified openings estimate visible article visits, not unique readers. Legacy requests may include tests and bots.")}</p>{ps.length ? <div className="panel flat"><div className="tb" style={{ '--c': 'minmax(0,1fr) 120px 120px 90px 110px' } as React.CSSProperties}><div className="th"><span>{T("Tiêu đề")}</span><span>{T("Loại")}</span><span>{T("Trạng thái")}</span><span className="r">{f.t("Lượt mở đủ điều kiện","Qualified openings")}</span><span className="r">{T("Sửa lần cuối")}</span></div>{ps.map((p) => <Link key={p.id} href={`${b}/${p.id}`}><span className="row"><Thumb id={p.coverId} craft={p.craft || w.craft} /><b className="b">{f.c(p.title, p.titleEn)}</b></span><span className="muted">{kindName(f, p.kind)}</span><span><span className={`tag ${statusKind(p.status === 'published' ? 'approved' : p.status === 'hidden' ? 'archived' : p.status)}`}>{f.t(...POST_STATUS[p.status])}</span></span><span className="r num" data-l={f.t("Lượt mở đủ điều kiện","Qualified openings")}>{w.demo || p.demo ? f.t('Minh họa','Demo') : num(p.qualifiedEngagedViews)}<small className="muted" style={{display:"block"}}>{w.demo || p.demo ? f.t('Không tính lượt mở','Excluded from opening metrics') : f.t(`Từ ${day(p.engagementSince)}`,`Since ${day(p.engagementSince)}`)}{p.views>0 && <><br/>{f.t(`Cũ: ${num(p.views)}`,`Legacy: ${num(p.views)}`)}</>}</small></span><span className="r dt muted">{day(p.updatedAt)}</span></Link>)}</div></div>
      : <Empty title={T("Chưa có bài nào")} text={T("Bài đầu tiên nên là chuyện xưởng bắt đầu thế nào.")}><Link className="btn" href={`${b}/moi`}>{T("Viết bài đầu tiên")}</Link></Empty>}</div></main>;
}
