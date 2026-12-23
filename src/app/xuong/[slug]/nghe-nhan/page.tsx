import Link from 'next/link';
import { eq } from 'drizzle-orm';
import { Icon } from '@/components/icon';
import { Bar, Empty, Thumb } from '@/components/ui';
import { artisans, db } from '@/db';
import { pageWorkshop } from '@/lib/auth';
export const metadata = { title: 'Nghệ nhân' };
export default async function Page({ params }: { params: Promise<{ slug: string }> }) {
  const { workshop: w } = await pageWorkshop((await params).slug), b = `/xuong/${w.slug}/nghe-nhan`;
  const as = await db.select().from(artisans).where(eq(artisans.workshopId, w.id)).orderBy(artisans.createdAt);
  return <main className="page"><Bar title="Nghệ nhân" back={`/xuong/${w.slug}/them`}><Link className="btn sm" href={`${b}/moi`}><Icon n="plus" s={20} />Thêm</Link></Bar>{as.length ? <div className="list">{as.map((a) => <Link key={a.id} href={`${b}/${a.id}`}><Thumb id={a.imageId} craft="khac" /><span className="grow"><b className="b">{a.name}</b><span className="small muted" style={{ display: 'block' }}>{a.title}</span></span><Icon n="next" s={20} /></Link>)}</div> : <Empty title="Chưa có ai" text="Tên người làm in trên hộ chiếu, đó là điều người mua muốn biết nhất."><Link className="btn" href={`${b}/moi`}>Thêm nghệ nhân</Link></Empty>}</main>;
}
