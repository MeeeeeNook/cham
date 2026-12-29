import { getF } from '@/lib/lang';
import { and, eq } from 'drizzle-orm';
import { notFound } from 'next/navigation';
import QRCode from 'qrcode';
import { Back, Print } from '@/components/client';
import { batches, db, members } from '@/db';
import { pageUser } from '@/lib/auth';
import { showCode, siteUrl } from '@/lib/passport';
import { one, type SP } from '@/lib/query';
import { isId } from '@/lib/util';
export const metadata = { title: 'In tem', robots: { index: false } };
export default async function Page({ params, searchParams }: { params: Promise<{ id: string }>; searchParams: SP }) {
  const { T } = await getF();
  const { id } = await params, u = await pageUser(`/in/${id}`);
  const x = isId(id) ? await db.query.batches.findFirst({ where: eq(batches.id, id), with: { product: true, workshop: { columns: { slug: true } }, passports: { orderBy: (p, { asc }) => asc(p.serial) } } }) : null;
  const [m] = x ? await db.select().from(members).where(and(eq(members.workshopId, x.workshopId), eq(members.userId, u.id))) : [];
  if (!x || !m) notFound();
  const base = await siteUrl(), so = one((await searchParams).so), list = x.passports.filter((p) => p.status === 'active' && (!so || p.code === so));
  if (so && !list.length) notFound();
  const qr = await Promise.all(list.map((p) => QRCode.toString(`${base}/p/${p.code}`, { type: 'svg', margin: 0, errorCorrectionLevel: 'M' })));
  return <main className="print"><style>{`
    .print{max-width:210mm;margin:0 auto;padding:16px}
    .labels{display:grid;grid-template-columns:repeat(auto-fill,minmax(150px,1fr));gap:10px}
    .label{background:#fff;border:1px dashed #8e96b0;padding:8px;display:grid;grid-template-rows:auto auto 1fr auto;justify-items:center;text-align:center;font-size:10px;line-height:1.3;break-inside:avoid;color:#000}
    .label .q{width:24mm;height:24mm}.label .q svg{width:100%;height:100%}.label b{font-size:11.5px}.label .nm{display:-webkit-box;-webkit-line-clamp:2;-webkit-box-orient:vertical;overflow:hidden}.label .hint{font-size:8.5px;color:#333}.label .q+.hint{margin-top:1.2mm}
    .label .claim{border-top:1px dashed #8e96b0;margin-top:4px;padding-top:4px;width:100%}.label .claim b{font-size:14px;letter-spacing:.08em}
    @page{size:A4;margin:10mm}@media print{body{background:#fff}.noprint{display:none!important}.print{padding:0;max-width:none}.labels{grid-template-columns:repeat(4,1fr);grid-auto-rows:66mm;gap:3mm}.label{padding:2mm}}
  `}</style><header className="bar noprint"><Back href={`/xuong/${x.workshop.slug}/ho-chieu/lo/${id}`} /><h1>{T("In tem")}</h1><Print /></header>
    <div className="noprint stack" style={{ marginBottom: 16 }}><p>{T("Khổ A4, 16 tem một trang. Dán phần trên lên món đồ. Cắt phần dưới, bỏ vào hộp hoặc đưa tận tay người mua, vì ai có mã sở hữu đều đứng tên được món đồ.")}</p><p className="small muted">{T("Trên điện thoại, bạn có thể chọn lưu thành PDF rồi gửi ra tiệm in.")}</p></div>
    <div className="labels">{list.map((p, i) => <div key={p.id} className="label"><span className="q" dangerouslySetInnerHTML={{ __html: qr[i] }} /><span className="hint">Quét để xem ai làm<br />Scan to see who made it</span><div><b className="nm">{p.snapshot.product.name}</b><span>{T("Số {0}, {1}", p.serial, p.snapshot.workshop.name)}</span><br /><span>{showCode(p.code)}</span></div><div className="claim"><span className="hint">Nhập mã này để đứng tên món đồ<br />Enter this code to register it</span><br /><b>{u.guest ? '••••••' : p.claimCode}</b><br /><span className="hint">{showCode(p.code)}</span></div></div>)}</div></main>;
}
