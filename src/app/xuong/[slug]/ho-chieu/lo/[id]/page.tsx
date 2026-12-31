import { getF, metaT } from '@/lib/lang';
import Link from 'next/link';
import { notFound } from 'next/navigation';
import { and, eq } from 'drizzle-orm';
import { ChipButton } from '@/components/chip-button';
import { Icon } from '@/components/icon';
import { Bar, Thumb } from '@/components/ui';
import { batches, db } from '@/db';
import { pageWorkshop } from '@/lib/auth';

import { showCode } from '@/lib/passport';
import { one, type SP } from '@/lib/query';
import { isId } from '@/lib/util';
export const generateMetadata = metaT('Lô hộ chiếu');
export default async function Page({ params, searchParams }: { params: Promise<{ slug: string; id: string }>; searchParams: SP }) {
  const { T, t, day } = await getF();
  const { slug, id } = await params, { workshop: w } = await pageWorkshop(slug), b = `/xuong/${slug}/ho-chieu`;
  const x = isId(id) ? await db.query.batches.findFirst({ where: and(eq(batches.id, id), eq(batches.workshopId, w.id)), with: { product: true, passports: { orderBy: (p, { asc }) => asc(p.serial), columns: { code: true, serial: true, status: true, ownerId: true, orderItemId: true, plainAt: true, snapshot: true }, with: { tag: { columns: { id: true } } } } } }) : null;
  if (!x) notFound();
  const bare = x.passports.some((p) => !p.tag && !p.plainAt && p.status === 'active' && !p.ownerId);
  const pic = x.passports[0]?.snapshot.product.images[0];
  return <main className="page"><Bar title={T("Lô hộ chiếu")} back={b} /><div className="stack l">{one((await searchParams).moi) && <p className="msg ok" role="status">{T("Đã cấp {0} hộ chiếu. In tem rồi dán lên từng món.", x.quantity)}</p>}
    <div className="card row top"><Thumb id={pic} craft={x.product.craft} /><div className="grow"><h2>{x.product.name}</h2><p className="muted">{T("{0} chiếc, làm xong {1}", x.quantity, day(x.madeOn))}</p>{x.note && <p>{x.note}</p>}</div></div>
    <div className="btns"><Link className="btn" href={`/in/${id}`}>{T("In tem")}</Link><a className="btn alt" href={`${b}/lo/${id}/tep`}>{T("Tải tệp CSV")}</a></div>{bare && <ChipButton w={slug} product={x.productId} className="btn alt full">{t('Ghi thẻ NFC', 'Write NFC tags')}</ChipButton>}
    <section className="stack"><h2>{T("Từng chiếc")}</h2><div className="list">{x.passports.map((p) => <Link key={p.code} href={`${b}/${p.code}`}><span className="grow"><b className="b">{T("Số {0}", p.serial)}</b><span className="small muted num" style={{ display: 'block' }}>{showCode(p.code)}</span></span>{(p.tag || p.plainAt) && <span className="tag">{T("NFC")}</span>}{p.status === 'recalled' ? <span className="tag bad">{T("Thu hồi")}</span> : p.ownerId ? <span className="tag ok">{T("Có chủ")}</span> : p.orderItemId ? <span className="tag">{T("Đang giao")}</span> : null}<Icon n="next" s={20} /></Link>)}</div></section></div></main>;
}
