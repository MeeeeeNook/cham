import { desc } from 'drizzle-orm';
import { setUser } from '@/actions/admin';
import { ActButton, Sheet } from '@/components/client';
import { ResetSheet } from '@/components/gift';
import { Bar, Empty, Pager } from '@/components/ui';
import { db, users } from '@/db';
import { pageAdmin } from '@/lib/auth';
import { canHoldAdmin, isRealAdmin } from '@/lib/admin-role';
import { day } from '@/lib/format';
import { match, one, pageNo, type SP } from '@/lib/query';
export const metadata = { title: 'Người dùng' };
const N = 30;
export default async function Page({ searchParams }: { searchParams: SP }) {
  const me = await pageAdmin(), s = await searchParams, q = one(s.q).trim().slice(0, 80), page = pageNo(one(s.trang));
  const rows = await db.select({ id: users.id, name: users.name, phone: users.phone, email: users.email, role: users.role, locked: users.locked, demo: users.demo, guest: users.guest, createdAt: users.createdAt }).from(users).where(q ? match(q, [users.name, users.phone, users.email]) : undefined).orderBy(desc(users.createdAt)).limit(N + 1).offset((page - 1) * N);
  return <main className="page"><Bar title="Người dùng" back="/quan-tri/them" /><div className="stack"><form className="row"><input className="in grow" name="q" defaultValue={q} placeholder="Tên, số điện thoại, email" aria-label="Tìm người dùng" /><button className="btn alt">Tìm</button></form>
    {rows.length ? <div className="list">{rows.slice(0, N).map((u) => <div key={u.id}><span className="grow"><b className="b">{u.name}</b><span className="small muted" style={{ display: 'block' }}>{u.phone ?? u.email ?? 'Không còn liên hệ'}, từ {day(u.createdAt)}</span></span>{u.guest ? <span className="tag warn">Xem thử</span> : u.demo && <span className="tag warn">Minh họa</span>}{u.role === 'admin' && <span className={`tag ${isRealAdmin(u)?'ok':'bad'}`}>{isRealAdmin(u)?'Quản trị':'Quyền quản trị không hiệu lực'}</span>}{u.locked && <span className="tag bad">Khóa</span>}{u.id !== me.id && <Sheet title={u.name} trigger="Sửa" className="btn alt sm"><ResetSheet id={u.id} name={u.name} />{(u.role === 'admin' || canHoldAdmin(u)) ? <ActButton action={setUser} hidden={{ id: u.id, to: u.role === 'admin' ? 'user' : 'admin' }} className="btn alt" sure={u.role === 'admin' ? `${u.name} sẽ không vào khu quản trị được nữa.` : `${u.name} sẽ duyệt được xưởng, sản phẩm, bài viết và xem được thông tin mọi người. Chỉ trao cho người trong nhóm.`}>{u.role === 'admin' ? 'Bỏ quyền quản trị' : 'Cho làm quản trị'}</ActButton> : <p className="small muted">Tài khoản minh họa, xem thử hoặc đang khóa không được cấp quyền quản trị.</p>}<ActButton action={setUser} hidden={{ id: u.id, to: u.locked ? 'unlock' : 'lock' }} className={u.locked ? 'btn' : 'btn bad'} sure={u.locked ? `${u.name} đăng nhập lại được ngay.` : `${u.name} bị đăng xuất khỏi mọi máy và không vào lại được. Xưởng và hộ chiếu của họ vẫn còn.`} why={u.locked ? undefined : 'Lý do, để người khác trong nhóm biết'}>{u.locked ? 'Mở khóa' : 'Khóa tài khoản'}</ActButton></Sheet>}</div>)}</div> : <Empty title="Không tìm thấy ai" />}<Pager page={page} more={rows.length > N} href={(p) => `?${new URLSearchParams({ ...(q ? { q } : {}), trang: String(p) })}`} /></div></main>;
}
