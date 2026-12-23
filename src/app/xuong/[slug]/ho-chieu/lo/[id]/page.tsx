import Link from 'next/link';
import { notFound } from 'next/navigation';
import { and, eq } from 'drizzle-orm';
import { Icon } from '@/components/icon';
import { Bar, Thumb } from '@/components/ui';
import { batches, db } from '@/db';
import { pageWorkshop } from '@/lib/auth';
import { day } from '@/lib/format';
import { showCode } from '@/lib/passport';
import { one, type SP } from '@/lib/query';
import { isId } from '@/lib/util';
export const metadata = { title: 'Lô hộ chiếu' };
export default async function Page({ params, searchParams }: { params: Promise<{ slug: string; id: string }>; searchParams: SP }) {
  const { slug, id } = await params, { workshop: w } = await pageWorkshop(slug), b = `/xuong/${slug}/ho-chieu`;
  const x = isId(id) ? await db.query.batches.findFirst({ where: and(eq(batches.id, id), eq(batches.workshopId, w.id)), with: { product: true, passports: { orderBy: (p, { asc }) => asc(p.serial), columns: { code: true, serial: true, status: true, ownerId: true, orderItemId: true, snapshot: true }, with: { tag: { columns: { id: true } } } } } }) : null;
  if (!x) notFound();
  const pic = x.passports[0]?.snapshot.product.images[0];
  return <main className="page"><Bar title="Lô hộ chiếu" back={b} /><div className="stack l">{one((await searchParams).moi) && <p className="msg ok" role="status">Đã cấp {x.quantity} hộ chiếu. In tem rồi dán lên từng món.</p>}
    <div className="card row top"><Thumb id={pic} craft={x.product.craft} /><div className="grow"><h2>{x.product.name}</h2><p className="muted">{x.quantity} chiếc, làm xong {day(x.madeOn)}</p>{x.note && <p>{x.note}</p>}</div></div>
    <div className="btns"><Link className="btn" href={`/in/${id}`}>In tem</Link><a className="btn alt" href={`${b}/lo/${id}/tep`}>Tải tệp CSV</a></div>
    <section className="stack"><h2>Từng chiếc</h2><div className="list">{x.passports.map((p) => <Link key={p.code} href={`${b}/${p.code}`}><span className="grow"><b className="b">Số {p.serial}</b><span className="small muted num" style={{ display: 'block' }}>{showCode(p.code)}</span></span>{p.tag && <span className="tag">NFC</span>}{p.status === 'recalled' ? <span className="tag bad">Thu hồi</span> : p.ownerId ? <span className="tag ok">Có chủ</span> : p.orderItemId ? <span className="tag">Đang giao</span> : null}<Icon n="next" s={20} /></Link>)}</div></section></div></main>;
}
