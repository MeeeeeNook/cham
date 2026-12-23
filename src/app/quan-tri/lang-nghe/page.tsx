import Link from 'next/link';
import { demo } from '@/actions/admin';
import { Form, Submit } from '@/components/client';
import { Icon } from '@/components/icon';
import { Bar, Empty } from '@/components/ui';
import { db, villages } from '@/db';
import { pageAdmin } from '@/lib/auth';
import { craftName } from '@/lib/format';
export const metadata = { title: 'Làng nghề' };
export default async function Page() {
  await pageAdmin();
  const vs = await db.query.villages.findMany({ orderBy: villages.name });
  return <main className="page"><Bar title="Làng nghề" back="/quan-tri/them"><Link className="btn sm" href="/quan-tri/lang-nghe/moi"><Icon n="plus" s={20} />Thêm</Link></Bar>{vs.length ? <div className="list">{vs.map((v) => <Link key={v.id} href={`/quan-tri/lang-nghe/${v.id}`}><span className="grow"><b className="b">{v.name}</b><span className="small muted" style={{ display: 'block' }}>{craftName(v.craft)}, {v.province}</span></span><Icon n="next" s={20} /></Link>)}</div> : <Empty title="Chưa có làng nghề" text="Thêm nhanh 22 làng nghề có sẵn, rồi sửa lại theo ý bạn."><Form action={demo} hidden={{ to: 'villages' }}><Submit>Thêm danh sách có sẵn</Submit></Form></Empty>}</main>;
}
