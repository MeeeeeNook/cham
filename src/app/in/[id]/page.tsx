import { and, eq } from 'drizzle-orm';
import { notFound } from 'next/navigation';
import QRCode from 'qrcode';
import { Back, Print } from '@/components/client';
import { batches, db, members } from '@/db';
import { pageUser } from '@/lib/auth';
import { showCode, siteUrl } from '@/lib/passport';
import { isId } from '@/lib/util';
export const metadata = { title: 'In tem', robots: { index: false } };
export default async function Page({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params, u = await pageUser(`/in/${id}`);
  const x = isId(id) ? await db.query.batches.findFirst({ where: eq(batches.id, id), with: { product: true, passports: { orderBy: (p, { asc }) => asc(p.serial) } } }) : null;
  const [m] = x ? await db.select().from(members).where(and(eq(members.workshopId, x.workshopId), eq(members.userId, u.id))) : [];
  if (!x || !m) notFound();
  const base = await siteUrl(), list = x.passports.filter((p) => p.status === 'active');
  const qr = await Promise.all(list.map((p) => QRCode.toString(`${base}/p/${p.code}`, { type: 'svg', margin: 0, errorCorrectionLevel: 'M' })));
  return <main className="print"><style>{`
    .print{max-width:210mm;margin:0 auto;padding:16px}
    .labels{display:grid;grid-template-columns:repeat(auto-fill,minmax(150px,1fr));gap:10px}
    .label{background:#fff;border:1px dashed #8e96b0;padding:10px;display:grid;justify-items:center;text-align:center;font-size:11px;line-height:1.35;break-inside:avoid;color:#000}
    .label .q{width:26mm;height:26mm}.label .q svg{width:100%;height:100%}.label b{font-size:12.5px}
    .label .claim{border-top:1px dashed #8e96b0;margin-top:8px;padding-top:8px;width:100%}
    @page{size:A4;margin:10mm}@media print{body{background:#fff}.noprint{display:none!important}.print{padding:0;max-width:none}.labels{grid-template-columns:repeat(4,1fr);gap:4mm}}
  `}</style><header className="bar noprint"><Back href={`/xuong`} /><h1>In tem</h1><Print /></header>
    <div className="noprint stack" style={{ marginBottom: 16 }}><p>Khổ A4, 4 tem mỗi hàng. Dán phần trên lên món đồ. Cắt phần dưới, bỏ vào hộp hoặc đưa tận tay người mua, vì ai có mã sở hữu đều đứng tên được món đồ.</p><p className="small muted">Trên điện thoại, bạn có thể chọn lưu thành PDF rồi gửi ra tiệm in.</p></div>
    <div className="labels">{list.map((p, i) => <div key={p.id} className="label"><span className="q" dangerouslySetInnerHTML={{ __html: qr[i] }} /><b style={{ marginTop: 6 }}>{p.snapshot.product.name}</b><span>Số {p.serial}, {p.snapshot.workshop.name}</span><span>{showCode(p.code)}</span><div className="claim">Mã sở hữu, giữ kín<br /><b>{p.claimCode}</b><br />{showCode(p.code)}</div></div>)}</div></main>;
}
