import Link from 'next/link';
import { Crumbs, Empty, ShopCard } from '@/components/ui';
import { isCraft } from '@/lib/format';
import { getF, meta } from '@/lib/lang';
import { one, type SP } from '@/lib/query';
import { countBy, shopsQuery } from '@/lib/shop';
export const generateMetadata = meta('Nhà bán', 'Workshops');
export default async function Page({ searchParams }: { searchParams: SP }) {
  const { t, craftName } = await getF(), nghe = one((await searchParams).nghe), [all, ns] = await Promise.all([shopsQuery(200), countBy()]);
  const ks = [...new Set(all.map((w) => w.craft))], list = isCraft(nghe) ? all.filter((w) => w.craft === nghe) : all;
  return <main className="wrap"><Crumbs items={[[t('Trang chủ', 'Home'), '/'], [t('Nhà bán', 'Workshops')]]} /><div className="head" style={{ paddingTop: 4 }}><h1>{t('Nhà bán trên CHẠM', 'Workshops on CHẠM')}</h1><p>{t('Xưởng nào cũng được CHẠM gọi điện xác minh trước khi lên đây. Vào từng trang để xem người làm, lịch sử xưởng và cách ghé thăm.', 'We call and verify every workshop before it appears here. Open a page to meet the makers, read the history and plan a visit.')}</p></div>
    {ks.length > 1 && <nav className="chips" aria-label={t('Theo nghề', 'By craft')} style={{ marginBottom: 20 }}><Link className="chip" href="/nha-ban" aria-current={!nghe ? 'true' : undefined}>{t('Tất cả', 'All')}</Link>{ks.map((k) => <Link key={k} className="chip" href={`/nha-ban?nghe=${k}`} aria-current={k === nghe ? 'true' : undefined}>{craftName(k)}</Link>)}</nav>}
    {list.length ? <div className="sgrid">{list.map((w) => <ShopCard key={w.id} w={w} n={ns.get(w.id)} />)}</div> : <Empty title={t('Chưa có xưởng nào', 'No workshops yet')} />}
    <p style={{ padding: '32px 0 48px' }} className="muted">{t('Bạn có xưởng? ', 'Have a workshop? ')}<Link className="link" href="/xuong">{t('Xem cách lên trang này', 'See how to join')}</Link></p></main>;
}
