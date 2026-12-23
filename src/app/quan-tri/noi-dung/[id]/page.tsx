import { draftKeyFor } from '@/lib/draft-key';
import Link from 'next/link';
import { notFound } from 'next/navigation';
import { eq } from 'drizzle-orm';
import { deletePost, reviewPost } from '@/actions/community';
import { ActButton, Field, Form, Sheet, Submit } from '@/components/client';
import { Md } from '@/components/md';
import { PostEditor } from '@/components/post-editor';
import { Bar, byline, statusKind } from '@/components/ui';
import { db, posts } from '@/db';
import { isRealAdmin } from '@/lib/admin-role';
import { pageAdmin } from '@/lib/auth';
import { when } from '@/lib/format';
import { KINDS, POST_STATUS } from '@/lib/posts';
import { one, type SP } from '@/lib/query';
import { postWith, villageOptions } from '@/lib/shop';
import { postSeen } from '@/lib/review-snapshot';
import { isId } from '@/lib/util';
export const metadata = { title: 'Duyệt bài' };
export default async function Page({ params, searchParams }: { params: Promise<{ id: string }>; searchParams: SP }) {
  const user = await pageAdmin();
  const { id } = await params, s = await searchParams, p = isId(id) ? await db.query.posts.findFirst({ where: eq(posts.id, id), with: postWith }) : null;
  if (!p) notFound();
  const seen = postSeen(p);
  const ours = !p.workshopId && (!p.author || isRealAdmin(p.author)), edit = one(s.sua) || one(s.luu) && ours;
  return <main className="page"><Bar title={ours ? 'Bài của CHẠM' : 'Duyệt bài'} back="/quan-tri/noi-dung"><span className={`tag ${statusKind(p.status === 'published' ? 'approved' : p.status)}`}>{POST_STATUS[p.status][0]}</span></Bar><div className="stack l">{one(s.luu) && <p className="msg ok" role="status">Đã lưu.</p>}
    <p className="muted">{KINDS[p.kind][0]}, {byline(p)}, sửa lúc {when(p.updatedAt)}</p>
    <div className="acts">{p.status === 'pending' && <><Form action={reviewPost} hidden={{ id, seen, go: 'publish' }}><Submit className="btn">Duyệt và đăng</Submit></Form><Sheet title="Trả lại để sửa" trigger="Trả lại" className="btn bad"><Form action={reviewPost} hidden={{ id, go: 'back', seen }}><Field label="Cần sửa gì? Người viết sẽ đọc được" name="note" area rows={3} /><Submit className="btn bad full">Trả lại</Submit></Form></Sheet></>}
      {p.status === 'published' && <><Link className="btn alt" href={`/bai/${p.slug}`}>Xem trên trang</Link><ActButton action={reviewPost} hidden={{ id, go: 'feature', seen }} className="btn alt">{p.featured ? 'Bỏ ghim' : 'Ghim lên đầu'}</ActButton><ActButton action={reviewPost} hidden={{ id, go: 'hide', seen }} className="btn alt" sure="Bài biến khỏi trang, hiện lại được bất cứ lúc nào." why={ours ? undefined : 'Lý do, người viết sẽ đọc được'}>Ẩn bài</ActButton></>}{p.status === 'hidden' && <ActButton action={reviewPost} hidden={{ id, go: 'show', seen }} className="btn">Hiện lại</ActButton>}
      {p.reviewNote && <p className="msg info"><b>Lời nhắn lần trước</b>{p.reviewNote}</p>}{ours && !edit && <Link className="btn alt" href="?sua=1">Sửa bài</Link>}<ActButton action={deletePost} hidden={{ id, as: 'cham' }} className="btn bad" sure="Bài và bình luận sẽ mất hẳn, không lấy lại được." why={ours ? undefined : 'Lý do, người viết sẽ đọc được'}>Xóa hẳn</ActButton></div>
    {edit ? <PostEditor key={`${draftKeyFor(user, `bai-cham-${p.id}`) ?? 'preview'}:${p.updatedAt.toISOString()}`} draftKey={draftKeyFor(user, `bai-cham-${p.id}`)} p={p} as="cham" villages={await villageOptions()} /> : <>{p.coverId && <img src={`/anh/${p.coverId}`} alt="" style={{ borderRadius: 12, width: '100%', maxHeight: 320, objectFit: 'cover' }} />}<div className="ss"><h2>{p.title}</h2>{p.excerpt && <p>{p.excerpt}</p>}<Md text={p.body} /></div>{p.bodyEn ? <div className="ss" lang="en"><h2>{p.titleEn}</h2>{p.excerptEn && <p>{p.excerptEn}</p>}<Md text={p.bodyEn} /></div> : <p className="msg info">Bài này chưa có bản tiếng Anh. Bài cộng đồng được phép như vậy.</p>}</>}</div></main>;
}
