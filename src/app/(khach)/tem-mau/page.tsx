import { DISCLOSED_NO_INDEX } from '@/lib/demo-seo';
import Link from 'next/link';
import { and, asc, eq, isNull } from 'drizzle-orm';
import { TryTap } from '@/components/try-tap';
import { Crumbs, Empty, Qr } from '@/components/ui';
import { db, passports, products, workshops } from '@/db';
import { getF, meta } from '@/lib/lang';
import { showCode, siteUrl } from '@/lib/passport';
import { activePublicPassport, publicSimulatorTag } from '@/lib/catalog-nfc';
export const generateMetadata = meta('Tem để quét thử', 'Tags to try',{robots:DISCLOSED_NO_INDEX});
/** Mỗi dòng sản phẩm một tem đang chạy, kèm mã sở hữu để thử cả bước nhận và sang tên. */
export default async function Page() {
  const { t, c } = await getF(), base = await siteUrl();
  const [rows,simulator] = await Promise.all([db.select({ code: passports.code, claim: passports.claimCode, serial: passports.serial, s: passports.snapshot, pid: passports.productId }).from(passports).innerJoin(products,eq(products.id,passports.productId)).innerJoin(workshops, eq(workshops.id, passports.workshopId))
    .where(and(eq(workshops.demo, true), activePublicPassport(),isNull(passports.ownerId))).orderBy(asc(passports.createdAt), asc(passports.serial)).limit(600),publicSimulatorTag()]);
  const seen = new Set<string>(), list = rows.filter((r) => r.serial > 2 && !seen.has(r.pid) && seen.add(r.pid));
  return <main className="wrap" style={{ paddingBottom: 48 }}><Crumbs items={[[t('Quét tem', 'Scan'), '/quet'], [t('Tem để quét thử', 'Tags to try')]]} /><div className="head" style={{ paddingTop: 4 }}><h1>{t('Tem để quét thử', 'Tags to try')}</h1><p>{t('Mở trang này trên máy tính hoặc in ra giấy, rồi dùng camera điện thoại quét. Mỗi mã mở một hộ chiếu minh họa. Mã sở hữu mẫu dành cho thử nghiệm nhận và sang tên trên CHẠM, không xác nhận quyền sở hữu hiện vật thật.', 'Open this page on a computer or print it, then point your phone camera at a code. Each one opens an illustrative passport. The sample claim code lets you try claiming and transferring a CHẠM record, not establish ownership of a physical object.')}</p></div>
    {list.length ? <div className="tagsheet">{list.map((r) => <div key={r.code} className="tagc"><Qr text={`${base}/p/${r.code}`} size={132} label={`QR ${showCode(r.code)}`} /><div><b>{c(r.s.product.name, r.s.product.nameEn)}</b><span className="small muted">{t('Chiếc số', 'Piece no.')} {r.serial}, {r.s.workshop.name}</span><span className="small">{t('Số hộ chiếu', 'Passport no.')} <span className="num">{showCode(r.code)}</span></span><span className="small">{t('Mã sở hữu', 'Claim code')} <b className="num">{r.claim}</b></span><Link className="link small noprint" href={`/p/${r.code}`}>{t('Mở thẳng', 'Open')}</Link></div></div>)}</div> : <Empty title={t('Chưa có tem', 'No tags yet')} />}
    {<section className="sec noprint" id="nfc"><div className="ss" style={{ maxWidth: '46em' }}><h2>{t('Chạm thử tem NFC', 'Try an NFC tap')}</h2><p>{t('Nút dưới tạo dữ liệu chạm NFC mô phỏng theo cơ chế xác thực dự kiến cho NTAG 424 DNA. Trang sẽ báo kết quả chạm thử, không phải xác nhận chip thật. Sau khi tiếp nhận lần chạm, gửi lại đường dẫn xác thực đã dùng sẽ bị từ chối; link kết quả chỉ giữ xác nhận trong trình duyệt ban đầu trong 10 phút. Chưa thử chip vật lý.', 'The button generates simulated NFC tap data for the intended NTAG 424 DNA authentication flow. The page reports a trial tap, not physical-chip verification. Once accepted, the used authentication link is rejected on replay; the result only stays verified in the original browser for ten minutes. Physical chips have not been tested.')}</p>{simulator?<TryTap/>:<p className="msg warn">{t("Hiện chưa có tem mô phỏng đang hoạt động để thử.", "No active simulated tag is available to try right now.")} <Link className="link" href="/hoi-dap">{t("Tìm hiểu thêm","Learn more")}</Link></p>}</div></section>}</main>;
}
