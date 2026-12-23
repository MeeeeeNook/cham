import Link from 'next/link';
import { eq } from 'drizzle-orm';
import { Crumbs, Photo } from '@/components/ui';
import { db, villages, workshops } from '@/db';
import { isCraft } from '@/lib/format';
import { getF, meta } from '@/lib/lang';
import { one, type SP } from '@/lib/query';
import { VillageMap } from '@/components/village-map';
import { REGIONS, VISIT, type Region } from '@/lib/visit';
export const generateMetadata = meta('Làng nghề', 'Craft villages');
export default async function Page({ searchParams }: { searchParams: SP }) {
  const { t, c, craftName } = await getF(), s = await searchParams, nghe = one(s.nghe), vung = one(s.vung) in REGIONS ? (one(s.vung) as Region) : null, to = (o: Record<string, string>) => { const u = new URLSearchParams(Object.entries({ nghe, vung: vung ?? '', ...o }).filter(([, v]) => v)); return `/lang-nghe${u.size ? `?${u}` : ''}`; };
  const all = await db.query.villages.findMany({ orderBy: villages.name, with: { workshops: { where: eq(workshops.status, 'approved'), columns: { id: true, coverId: true } } } });
  const ks = [...new Set(all.map((v) => v.craft))], list = all.filter((v) => (!isCraft(nghe) || v.craft === nghe) && (!vung || (VISIT[v.slug]?.r ?? 'khac') === vung)).sort((a, b) => b.workshops.length - a.workshops.length);
  const on = list.filter((v) => v.workshops.length), off = list.filter((v) => !v.workshops.length);
  return <main className="wrap"><Crumbs items={[[t('Trang chủ', 'Home'), '/'], [t('Làng nghề', 'Craft villages')]]} /><div className="head" style={{ paddingTop: 4 }}><h1>{t('Làng nghề Việt Nam', 'Craft villages of Vietnam')}</h1><p>{t('Phần lớn đồ thủ công sinh ra từ một làng. Chọn một làng để biết nghề ở đó và các xưởng đang làm.', 'Most handicrafts belong to a village. Choose one to learn about its craft and the workshops that still practise it.')}</p></div>
    <nav className="chips" aria-label={t('Theo vùng', 'By area')}><Link className="chip" href={to({ vung: '' })} aria-current={!vung ? 'true' : undefined}>{t('Cả nước', 'All of Vietnam')}</Link>{(Object.keys(REGIONS) as Region[]).map((r) => <Link key={r} className="chip" href={to({ vung: r })} aria-current={r === vung ? 'true' : undefined}>{c(...REGIONS[r])}</Link>)}</nav>
    <nav className="chips" aria-label={t('Theo nghề', 'By craft')} style={{ marginTop: 10, marginBottom: 20 }}><Link className="chip" href={to({ nghe: '' })} aria-current={!nghe ? 'true' : undefined}>{t('Mọi nghề', 'All crafts')}</Link>{ks.map((k) => <Link key={k} className="chip" href={to({ nghe: k })} aria-current={k === nghe ? 'true' : undefined}>{craftName(k)}</Link>)}</nav>
    {!list.length && <p>{t('Chưa có làng nào khớp cả hai lựa chọn.', 'No village matches both choices yet.')}</p>}
    {on.length > 0 && <div className="sgrid">{on.map((v) => <Link key={v.id} className="sc" href={`/lang-nghe/${v.slug}`}><span className="im"><Photo id={v.workshops.find((w) => w.coverId)?.coverId} craft={v.craft} alt="" /></span><span className="tx"><h3>{v.name}</h3><span className="m">{craftName(v.craft)}, {v.province}</span><p>{c(v.about, v.aboutEn).split('\n')[0]}</p><span className="m">{t(`${v.workshops.length} xưởng trên CHẠM`, `${v.workshops.length} workshop${v.workshops.length > 1 ? 's' : ''} on CHẠM`)}</span></span></Link>)}</div>}
    {off.length > 0 && <section className="sec"><h2 style={{ marginBottom: 14 }}>{t('Các làng khác', 'More villages')}</h2><div className="agrid" style={{ gap: '18px 24px' }}>{off.map((v) => <Link key={v.id} className="ac" href={`/lang-nghe/${v.slug}`}><h3>{v.name}</h3><span className="m">{craftName(v.craft)}, {v.province}</span><p>{c(v.about, v.aboutEn).split('\n')[0]}</p></Link>)}</div></section>}
    {!nghe && !vung && <section className="sec" id="ban-do"><h2 style={{ marginBottom: 14 }}>{t('Bản đồ', 'Map')}</h2><VillageMap list={all} /></section>}</main>;
}
