import Link from 'next/link';
import { desc, eq } from 'drizzle-orm';
import { Icon } from '@/components/icon';
import { Bar, Empty, Photo } from '@/components/ui';
import { db, passports } from '@/db';
import { pageUser } from '@/lib/auth';
import { getF, meta } from '@/lib/lang';

export const generateMetadata = meta('Tủ đồ', 'Collection');
export default async function Page() {
  const { c, day, t } = await getF();
  const u = await pageUser('/tu-do');
  const ps = await db.query.passports.findMany({ where: eq(passports.ownerId, u.id), orderBy: desc(passports.claimedAt), limit: 200 });
  return <main className="page wide"><Bar title={t('Tủ đồ', 'Collection')} />{ps.length ? <div className="stack"><p className="muted">{t(`${ps.length} món đồ đứng tên bạn`, `${ps.length} piece${ps.length > 1 ? 's' : ''} in your name`)}</p><div className="grid">{ps.map((p) => <Link key={p.id} className="prod" href={`/p/${p.code}`}><span className="ph"><Photo id={p.snapshot.product.images[0]} craft={p.snapshot.product.craft} alt="" /></span><h3>{c(p.snapshot.product.name, p.snapshot.product.nameEn)}</h3><span className="small muted">{p.snapshot.workshop.name}</span><span className="small">{p.status === 'recalled' ? <span className="tag bad">{t('Đã thu hồi', 'Recalled')}</span> : p.claimedAt && t(`Từ ${day(p.claimedAt)}`, `Since ${day(p.claimedAt)}`)}</span></Link>)}</div></div>
    : <Empty title={t('Tủ đồ đang trống', 'Your collection is empty')} text={t('Quét tem trên món đồ của bạn rồi nhập mã sở hữu. Đồ mua trên CHẠM sẽ tự vào đây khi bạn bấm đã nhận hàng.', 'Scan the tag on a piece you own and enter its ownership code. Pieces bought on CHẠM arrive here once you confirm delivery.')} craft="gom"><Link className="btn" href="/quet"><Icon n="scan" s={22} />{t('Quét tem', 'Scan')}</Link></Empty>}</main>;
}
