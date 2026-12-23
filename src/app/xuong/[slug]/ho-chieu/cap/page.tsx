import { getF, metaT } from '@/lib/lang';
import Link from 'next/link';
import { and, eq } from 'drizzle-orm';
import { issue } from '@/actions/workshop';
import { Field, Form, Select, Submit } from '@/components/client';
import { Bar, Empty } from '@/components/ui';
import { db, products } from '@/db';
import { pageWorkshop } from '@/lib/auth';
import { MAX_BATCH, today } from '@/lib/format';
import { planOf } from '@/lib/passport';
import { one, type SP } from '@/lib/query';
export const generateMetadata = metaT('Cấp hộ chiếu');
export default async function Page({ params, searchParams }: { params: Promise<{ slug: string }>; searchParams: SP }) {
  const { T, num } = await getF();
  const { workshop: w } = await pageWorkshop((await params).slug), b = `/xuong/${w.slug}`;
  const [plan, ps] = await Promise.all([planOf(w.id), db.select({ id: products.id, name: products.name }).from(products).where(and(eq(products.workshopId, w.id), eq(products.status, 'active'))).orderBy(products.name)]);
  return <main className="page"><Bar title={T("Cấp hộ chiếu")} back={`${b}/ho-chieu`} />
    {w.status !== 'approved' ? <Empty title={T("Chờ duyệt xưởng")} text={T("Bạn cấp được hộ chiếu ngay sau khi CHẠM duyệt hồ sơ.")} /> : !ps.length ? <Empty title={T("Cần có sản phẩm đã duyệt")} text={T("Gửi sản phẩm để CHẠM duyệt, sau đó bạn cấp hộ chiếu được ngay.")}><Link className="btn" href={`${b}/san-pham/moi`}>{T("Thêm sản phẩm")}</Link></Empty>
      : <Form action={issue} hidden={{ w: w.slug }}><Select label={T("Sản phẩm")} name="product" options={Object.fromEntries(ps.map((p) => [p.id, p.name]))} empty={T("Chọn sản phẩm")} defaultValue={one((await searchParams).sp)} /><div className="two"><Field label={T("Số chiếc")} name="quantity" inputMode="numeric" defaultValue="1" /><Field label={T("Ngày làm xong")} name="madeOn" type="date" max={today()} defaultValue={today()} /></div><Field label={T("Ghi chú lô")} name="note" optional hint={T("Chỉ người trong xưởng thấy.")} /><p className="msg info">{T("Nội dung sản phẩm hiện tại sẽ được đóng dấu vào hộ chiếu và không sửa được nữa. Hãy đọc lại trước khi cấp.")}</p><Submit busy={T("Đang cấp…")}>{T("Cấp hộ chiếu")}</Submit><p className="small muted" style={{ textAlign: 'center' }}>{T("{0}Mỗi lô tối đa {1}.", plan.limit < 1e6 ? T("Còn {0} hộ chiếu trong gói {1}. ", num(plan.left), plan.name) : '', MAX_BATCH)}</p>{plan.left === 0 && <Link className="btn alt" href={`${b}/goi`}>{T("Nâng gói")}</Link>}</Form>}</main>;
}
