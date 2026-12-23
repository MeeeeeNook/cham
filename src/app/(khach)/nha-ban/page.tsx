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
  return <main className="wrap"><Crumbs items={[[t('Trang chủ', 'Home'), '/'], [t('Nhà bán', 'Workshops')]]} /><div className="head" style={{ paddingTop: 4 }}><h1>{t('Nhà bán trên CHẠM', 'Workshops on CHẠM')}</h1><p>{t('Hồ sơ xưởng thật cần qua quy trình xác minh trước khi đăng. Các xưởng demo có nhãn minh họa, không phải cơ sở đã được liên hệ xác minh. Vào từng trang để xem thông tin về người làm, lịch sử và cách ghé thăm.', 'Real workshop listings go through verification before publication. Demo workshops are labelled illustrations, not businesses that have been contacted and verified. Open a page for maker information, workshop history and visiting details.')}</p></div>
    {ks.length > 1 && <nav className="chips" aria-label={t('Theo nghề', 'By craft')} style={{ marginBottom: 20 }}><Link className="chip" href="/nha-ban" aria-current={!nghe ? 'true' : undefined}>{t('Tất cả', 'All')}</Link>{ks.map((k) => <Link key={k} className="chip" href={`/nha-ban?nghe=${k}`} aria-current={k === nghe ? 'true' : undefined}>{craftName(k)}</Link>)}</nav>}
    {list.length ? <div className="sgrid">{list.map((w) => <ShopCard key={w.id} w={w} n={ns.get(w.id)} />)}</div> : <Empty title={t('Chưa có xưởng nào', 'No workshops yet')} />}
    <p style={{ padding: '32px 0 48px' }} className="muted">{t('Bạn có xưởng? ', 'Have a workshop? ')}<Link className="link" href="/xuong">{t('Xem cách lên trang này', 'See how to join')}</Link></p></main>;
}
