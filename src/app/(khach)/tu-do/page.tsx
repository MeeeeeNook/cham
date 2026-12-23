import Link from 'next/link';
import { desc, eq } from 'drizzle-orm';
import { Icon } from '@/components/icon';
import { Bar, Empty, Photo } from '@/components/ui';
import { db, passports } from '@/db';
import { pageUser } from '@/lib/auth';
import { day } from '@/lib/format';
export const metadata = { title: 'Tủ đồ' };
export default async function Page() {
  const u = await pageUser('/tu-do');
  const ps = await db.query.passports.findMany({ where: eq(passports.ownerId, u.id), orderBy: desc(passports.claimedAt), limit: 200 });
  return <main className="page wide"><Bar title="Tủ đồ" />{ps.length ? <div className="stack"><p className="muted">{ps.length} món đồ đứng tên bạn</p><div className="grid">{ps.map((p) => <Link key={p.id} className="prod" href={`/p/${p.code}`}><span className="ph"><Photo id={p.snapshot.product.images[0]} craft={p.snapshot.product.craft} alt="" /></span><h3>{p.snapshot.product.name}</h3><span className="small muted">{p.snapshot.workshop.name}</span><span className="small">{p.status === 'recalled' ? <span className="tag bad">Đã thu hồi</span> : p.claimedAt && `Từ ${day(p.claimedAt)}`}</span></Link>)}</div></div>
    : <Empty title="Tủ đồ đang trống" text="Quét tem trên món đồ của bạn rồi nhập mã sở hữu. Đồ mua trên CHẠM sẽ tự vào đây khi bạn bấm đã nhận hàng." craft="gom"><Link className="btn" href="/quet"><Icon n="scan" s={22} />Quét tem</Link></Empty>}</main>;
}
