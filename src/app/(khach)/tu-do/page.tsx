import Link from 'next/link';
import { and, desc, eq, gt, isNull } from 'drizzle-orm';
import { cancelTransfer } from '@/actions/buyer';
import { ActButton } from '@/components/client';
import { Icon } from '@/components/icon';
import { Bar, Empty, Photo } from '@/components/ui';
import styles from '@/components/collections.module.css';
import { db, passports, transfers } from '@/db';
import { pageUser } from '@/lib/auth';
import { getF, meta } from '@/lib/lang';

export const generateMetadata = meta('Tủ đồ', 'Collection');
const left = (d: Date) => Math.max(1, Math.ceil((d.getTime() - Date.now()) / 864e5));
export default async function Page() {
  const { c, day, t } = await getF();
  const u = await pageUser('/tu-do');
  const ps = await db.query.passports.findMany({ where: eq(passports.ownerId, u.id), orderBy: desc(passports.claimedAt), limit: 200 });
  const out = await db.select({ id: passports.id, code: passports.code, serial: passports.serial, s: passports.snapshot, end: transfers.expiresAt, kind: transfers.kind }).from(transfers).innerJoin(passports, eq(passports.id, transfers.passportId)).where(and(eq(transfers.fromUser, u.id), eq(passports.ownerId, u.id), isNull(transfers.usedAt), gt(transfers.expiresAt, new Date())));
  return <main className="page wide"><Bar title={t('Tủ đồ', 'Collection')} /><Link href="/yeu-thich" className={styles.savedLink}><span className={styles.savedIcon}><Icon n="heart" s={20}/></span><span><b>{t('Bộ sưu tập đã lưu', 'Saved lists')}</b><span>{t('Gom và chia sẻ những món bạn thích, không cần sở hữu.', 'Organize and share favorites, even if you don’t own them.')}</span></span><span aria-hidden="true">›</span></Link>{ps.length ? <div className="stack">{out.length > 0 && <section className="stack" style={{ marginBottom: 10 }}><h2>{t('Đang chờ người nhận', 'Waiting to be accepted')}</h2><div className="list">{out.map((x) => <div key={x.id}><span className="grow"><Link className="b" href={`/p/${x.code}`}>{c(x.s.product.name, x.s.product.nameEn)}, {t('số', 'no.')} {x.serial}</Link><span className="small muted" style={{ display: 'block' }}>{x.kind === 'sale' ? t('Bán lại', 'Resale') : t('Tặng', 'Gift')}, {t(`đường dẫn còn ${left(x.end)} ngày`, `link valid for ${left(x.end)} more day${left(x.end) > 1 ? 's' : ''}`)}</span></span><ActButton action={cancelTransfer} hidden={{ id: x.id }} className="btn alt sm">{t('Hủy', 'Cancel')}</ActButton></div>)}</div></section>}<p className="muted">{t(`${ps.length} món đồ đứng tên bạn`, `${ps.length} piece${ps.length > 1 ? 's' : ''} in your name`)}</p><div className="grid">{ps.map((p) => <Link key={p.id} className="prod" href={`/p/${p.code}`}><span className="ph"><Photo id={p.snapshot.product.images[0]} craft={p.snapshot.product.craft} alt="" /></span><h3>{c(p.snapshot.product.name, p.snapshot.product.nameEn)}</h3><span className="small muted">{p.snapshot.workshop.name}</span><span className="small">{p.status === 'recalled' ? <span className="tag bad">{t('Đã thu hồi', 'Recalled')}</span> : p.claimedAt && t(`Từ ${day(p.claimedAt)}`, `Since ${day(p.claimedAt)}`)}</span></Link>)}</div></div>
    : <Empty title={t('Tủ đồ đang trống', 'Your collection is empty')} text={t('Quét tem trên món đồ rồi nhập mã trong hộp. Món đồ đứng tên bạn, sau này tặng hay bán lại đều sang tên được.', 'Scan the tag on a piece and enter the code from the box. It goes in your name, and you can pass that on when you give or resell it.')} craft="gom"><Link className="btn" href="/quet"><Icon n="scan" s={22} />{t('Quét tem', 'Scan')}</Link></Empty>}</main>;
}
