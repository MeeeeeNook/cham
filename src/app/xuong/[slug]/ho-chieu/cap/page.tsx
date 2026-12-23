import Link from 'next/link';
import { and, eq } from 'drizzle-orm';
import { issue } from '@/actions/workshop';
import { Field, Form, Select, Submit } from '@/components/client';
import { Bar, Empty } from '@/components/ui';
import { db, products } from '@/db';
import { pageWorkshop } from '@/lib/auth';
import { MAX_BATCH, num, today } from '@/lib/format';
import { planOf } from '@/lib/passport';
import { one, type SP } from '@/lib/query';
export const metadata = { title: 'Cấp hộ chiếu' };
export default async function Page({ params, searchParams }: { params: Promise<{ slug: string }>; searchParams: SP }) {
  const { workshop: w } = await pageWorkshop((await params).slug), b = `/xuong/${w.slug}`;
  const [plan, ps] = await Promise.all([planOf(w.id), db.select({ id: products.id, name: products.name }).from(products).where(and(eq(products.workshopId, w.id), eq(products.status, 'active'))).orderBy(products.name)]);
  return <main className="page"><Bar title="Cấp hộ chiếu" back={`${b}/ho-chieu`} />
    {w.status !== 'approved' ? <Empty title="Chờ duyệt cơ sở" text="Bạn cấp được hộ chiếu ngay sau khi CHẠM duyệt hồ sơ." /> : !ps.length ? <Empty title="Cần có sản phẩm đã duyệt" text="Gửi sản phẩm để CHẠM duyệt, sau đó bạn cấp hộ chiếu được ngay."><Link className="btn" href={`${b}/san-pham/moi`}>Thêm sản phẩm</Link></Empty>
      : <Form action={issue} hidden={{ w: w.slug }}><Select label="Sản phẩm" name="product" options={Object.fromEntries(ps.map((p) => [p.id, p.name]))} empty="Chọn sản phẩm" defaultValue={one((await searchParams).sp)} /><div className="two"><Field label="Số chiếc" name="quantity" inputMode="numeric" defaultValue="1" /><Field label="Ngày làm xong" name="madeOn" type="date" max={today()} defaultValue={today()} /></div><Field label="Ghi chú lô" name="note" optional hint="Chỉ người trong cơ sở thấy." /><p className="msg info">Nội dung sản phẩm hiện tại sẽ được đóng dấu vào hộ chiếu và không sửa được nữa. Hãy đọc lại trước khi cấp.</p><Submit busy="Đang cấp…">Cấp hộ chiếu</Submit><p className="small muted" style={{ textAlign: 'center' }}>{plan.limit < 1e6 ? `Còn ${num(plan.left)} hộ chiếu trong gói ${plan.name}. ` : ''}Mỗi lô tối đa {MAX_BATCH}.</p>{plan.left === 0 && <Link className="btn alt" href={`${b}/goi`}>Nâng gói</Link>}</Form>}</main>;
}
