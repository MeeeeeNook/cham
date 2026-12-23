import { getF } from '@/lib/lang';
import { and, eq } from 'drizzle-orm';
import { notFound } from 'next/navigation';
import QRCode from 'qrcode';
import { Back, Print } from '@/components/client';
import { batches, db, members, workshops } from '@/db';
import { pageUser } from '@/lib/auth';
import { showCode, siteUrl } from '@/lib/passport';
import { isId } from '@/lib/util';
import { one, type SP } from '@/lib/query';
export const metadata = { title: 'In tem', robots: { index: false } };
export default async function Page({ params, searchParams }: { params: Promise<{ id: string }>; searchParams: SP }) {
  const { T, t } = await getF();
  const rawSize=one((await searchParams).size), size=rawSize==='small'?'small':rawSize==='hang'?'hang':'standard';
  const per=size==='small'?25:size==='hang'?9:16;
  const { id } = await params, u = await pageUser(`/in/${id}`);
  const x = isId(id) ? await db.query.batches.findFirst({ where: eq(batches.id, id), with: { product: true, passports: { orderBy: (p, { asc }) => asc(p.serial) } } }) : null;
  const [m] = x ? await db.select().from(members).where(and(eq(members.workshopId, x.workshopId), eq(members.userId, u.id))) : [];
  if (!x || !m) notFound();
  const w = await db.query.workshops.findFirst({ where: eq(workshops.id, x.workshopId), columns: { demo: true } });
  const base = await siteUrl(), list = x.passports.filter((p) => p.status === 'active');
  const qr = await Promise.all(list.map((p) => QRCode.toString(`${base}/p/${p.code}`, { type: 'svg', margin: 4, errorCorrectionLevel: 'M' })));
  return <main className={`print print-${size}`}><style>{`
    .print{max-width:210mm;margin:0 auto;padding:16px}
    .labels{display:grid;grid-template-columns:repeat(auto-fill,minmax(150px,1fr));gap:10px}
    .label{background:#fff;border:1px dashed #8e96b0;padding:8px;display:grid;grid-template-rows:auto auto 1fr auto;justify-items:center;text-align:center;font-size:10px;line-height:1.3;break-inside:avoid;color:#000}
    .label .q{width:24mm;height:24mm}.label .q svg{width:100%;height:100%}.label b{font-size:11.5px}.label .nm{display:-webkit-box;-webkit-line-clamp:2;-webkit-box-orient:vertical;overflow:hidden}.label .hint{font-size:8.5px;color:#333}.label .q+.hint{margin-top:1.2mm}
     .print-small .label{font-size:9px;padding:4px}.print-small .label .q{width:20mm;height:20mm}.print-small .label b{font-size:10px}.print-small .label .hint{font-size:7px}.print-small .labels{grid-template-columns:repeat(auto-fill,minmax(110px,1fr))}
    .print-hang .label{grid-template-rows:auto auto auto 1fr auto;border-radius:10mm 10mm 2mm 2mm}.print-hang .label .q{width:30mm;height:30mm}.print-hang .labels{grid-template-columns:repeat(auto-fill,minmax(180px,1fr))}.label .hole{width:5mm;height:5mm;border:1px dashed #9aa0af;border-radius:50%;margin:1mm auto 2mm}
    .label .claim{border-top:1px dashed #8e96b0;margin-top:4px;padding-top:4px;width:100%}.label .claim b{font-size:14px;letter-spacing:.08em}
    @page{size:A4;margin:10mm}@media print{body{background:#fff}.noprint{display:none!important}.print{padding:0;max-width:none}.labels{grid-template-columns:repeat(4,1fr);grid-auto-rows:66mm;gap:3mm}.label{padding:2mm}.print-small .labels{grid-template-columns:repeat(5,1fr);grid-auto-rows:51mm;gap:2mm}.print-small .label{padding:1.5mm}.print-hang .labels{grid-template-columns:repeat(3,1fr);grid-auto-rows:86mm;gap:3mm}}
  `}</style><header className="bar noprint"><Back href={`/xuong`} /><h1>{T("In tem")}</h1><Print /></header>
    <div className="noprint stack" style={{ marginBottom: 16 }}><form className="row"><label className="field grow"><span>{t('Mẫu tem','Label format')}</span><select className="in" name="size" defaultValue={size}><option value="standard">{t('Tem thường (16/A4)','Standard (16/A4)')}</option><option value="small">{t('Tem nhỏ trang sức (25/A4)','Small jewellery labels (25/A4)')}</option><option value="hang">{t('Thẻ treo khăn, túi (9/A4)','Hang tags for scarves and bags (9/A4)')}</option></select></label><button className="btn alt" type="submit">{t('Đổi mẫu','Change format')}</button></form><p>{t(`Khổ A4, tối đa ${per} tem một trang. Dán hoặc gắn phần trên lên món đồ. Cắt phần dưới, bỏ vào hộp hoặc đưa tận tay người mua, vì ai có mã sở hữu đều đứng tên được món đồ.`, `A4, up to ${per} labels per page. Attach the top to the piece. Cut off the bottom and put it in the box or hand it to the buyer, because anyone with the claim code can register it.`)}</p>{size==='hang'&&<p className="small muted">{t('Đục lỗ tại vòng tròn nét đứt phía trên, không đục vào mã QR.','Punch at the dashed circle at the top, not through the QR code.')}</p>}{size==='small'&&<p className="small muted">{t('In đúng kích thước 100%, không thu nhỏ thêm. Thử quét bản in trước khi dán.','Print at 100% scale; do not shrink further. Test scanning a printed label before attaching.')}</p>}<p className="small muted">{T("Trên điện thoại, bạn có thể chọn lưu thành PDF rồi gửi ra tiệm in.")}</p></div>
    <div className="labels">{list.map((p, i) => <div key={p.id} className="label">{size==='hang'&&<span className="hole" aria-hidden="true"/>}<span className="q" dangerouslySetInnerHTML={{ __html: qr[i] }} /><span className="hint">Quét để xem ai làm<br />Scan to see who made it</span><div>{w?.demo && <b className="hint">{t("MINH HỌA","DEMO ONLY")}<br /></b>}<b className="nm">{p.snapshot.product.name}</b><span>{T("Số {0}, {1}", p.serial, p.snapshot.workshop.name)}</span><br /><span>{showCode(p.code)}</span></div><div className="claim"><span className="hint">Nhập mã này để đứng tên món đồ<br />Enter this code to register it</span><br /><b>{u.guest ? '••••••' : p.claimCode}</b><br /><span className="hint">{showCode(p.code)}</span></div></div>)}</div></main>;
}
