import Link from 'next/link';
import { and, asc, eq, isNull } from 'drizzle-orm';
import { TryTap } from '@/components/try-tap';
import { Crumbs, Empty, Qr } from '@/components/ui';
import { db, passports, workshops } from '@/db';
import { getF, meta } from '@/lib/lang';
import { showCode, siteUrl } from '@/lib/passport';
export const generateMetadata = meta('Tem để quét thử', 'Tags to try');
/** Tên trong hộ chiếu cũ còn chữ (thử), bỏ khi hiện ở đây. Hộ chiếu giữ nguyên. */
const plain = (s: string) => s.replace(/\s*\((thử|test|trial)\)\s*$/i, '');
/** Mỗi dòng sản phẩm một tem đang chạy, kèm mã sở hữu để thử cả bước nhận và sang tên. */
export default async function Page() {
  const { t, c } = await getF(), base = await siteUrl();
  const rows = await db.select({ code: passports.code, claim: passports.claimCode, serial: passports.serial, s: passports.snapshot, pid: passports.productId }).from(passports).innerJoin(workshops, eq(workshops.id, passports.workshopId))
    .where(and(eq(workshops.demo, true), eq(passports.status, 'active'), isNull(passports.ownerId))).orderBy(asc(passports.createdAt), asc(passports.serial)).limit(600);
  const seen = new Set<string>(), list = rows.filter((r) => r.serial > 2 && !seen.has(r.pid) && seen.add(r.pid));
  return <main className="wrap" style={{ paddingBottom: 48 }}><Crumbs items={[[t('Quét tem', 'Scan'), '/quet'], [t('Tem để quét thử', 'Tags to try')]]} /><div className="head" style={{ paddingTop: 4 }}><h1>{t('Tem để quét thử', 'Tags to try')}</h1><p>{t('Mở trang này trên máy tính hoặc in ra giấy, rồi dùng camera điện thoại quét. Mỗi mã mở trang của đúng một chiếc. Mã sở hữu ghi sẵn để bạn thử nhận món đồ và sang tên cho người khác.', 'Open this page on a computer or print it, then point your phone camera at a code. Each one opens the page of a single piece. The claim code is included so you can try claiming a piece and passing it on.')}</p></div>
    {list.length ? <div className="tagsheet">{list.map((r) => <div key={r.code} className="tagc"><Qr text={`${base}/p/${r.code}`} size={132} label={`QR ${showCode(r.code)}`} /><div><b>{plain(c(r.s.product.name, r.s.product.nameEn))}</b><span className="small muted">{t('Chiếc số', 'Piece no.')} {r.serial}, {plain(r.s.workshop.name)}</span><span className="small">{t('Số hộ chiếu', 'Passport no.')} <span className="num">{showCode(r.code)}</span></span><span className="small">{t('Mã sở hữu', 'Claim code')} <b className="num">{r.claim}</b></span><Link className="link small noprint" href={`/p/${r.code}`}>{t('Mở thẳng', 'Open')}</Link></div></div>)}</div> : <Empty title={t('Chưa có tem', 'No tags yet')} />}
    {list.length > 0 && <section className="sec noprint" id="nfc"><div className="ss" style={{ maxWidth: '46em' }}><h2>{t('Chạm thử tem NFC', 'Try an NFC tap')}</h2><p>{t('Chưa có chip trong tay thì bấm nút này, máy chủ tạo một lần chạm giống hệt chip NTAG 424 DNA. Trang mở ra báo tem thật. Chép đường dẫn đó gửi sang máy khác thì bị từ chối, vì chip tạo chữ ký mới cho mỗi lần chạm.', 'No chip at hand? This button makes a tap exactly like an NTAG 424 DNA chip would. The page confirms the tag. Send that link to another device and it is refused, because the chip signs every tap anew.')}</p><TryTap /></div></section>}</main>;
}
