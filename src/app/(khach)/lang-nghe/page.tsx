import Link from 'next/link';
import { Icon } from '@/components/icon';
import { Bar, Empty } from '@/components/ui';
import { db, villages } from '@/db';
import { craftName } from '@/lib/format';
export const metadata = { title: 'Làng nghề' };
export default async function Page() {
  const vs = await db.query.villages.findMany({ orderBy: villages.name });
  const by = Map.groupBy(vs, (v) => v.province);
  return <main className="page"><Bar title="Làng nghề" back="/kham-pha" />{vs.length ? <div className="stack l">{[...by].sort(([a], [b]) => a.localeCompare(b, 'vi')).map(([p, list]) => <section key={p} className="stack"><h2>{p}</h2><div className="list">{list.map((v) => <Link key={v.id} href={`/lang-nghe/${v.slug}`}><span className="grow"><b className="b">{v.name}</b><span className="small muted" style={{ display: 'block' }}>{craftName(v.craft)}</span></span><Icon n="next" s={20} /></Link>)}</div></section>)}</div> : <Empty title="Chưa có làng nghề" text="CHẠM đang bổ sung danh sách." />}</main>;
}
