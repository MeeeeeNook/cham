import Link from 'next/link';
import { eq } from 'drizzle-orm';
import { Crumbs, Photo } from '@/components/ui';
import { db, villages, workshops } from '@/db';
import { isCraft } from '@/lib/format';
import { getF, meta } from '@/lib/lang';
import { one, type SP } from '@/lib/query';
import { VillageMap } from '@/components/village-map';
import { REGIONS, VISIT, type Region } from '@/lib/visit';
import { villageWorkshopPhoto, workshopMatchesVillage } from '@/lib/relevance';
const AREAS = { ...REGIONS, hue: ['Huế','Huế'], south: ['Miền Nam','Southern Vietnam'] } as const;
type Area = keyof typeof AREAS;
const SOUTH = new Set(['TP. Hồ Chí Minh','Vĩnh Long','Đồng Tháp','Tây Ninh','Đồng Nai','An Giang','Cần Thơ','Cà Mau']);
export const generateMetadata = meta('Làng nghề', 'Craft villages');
export default async function Page({ searchParams }: { searchParams: SP }) {
  const { t, c, craftName } = await getF(), s = await searchParams, nghe = one(s.nghe), province = one(s.tinh).trim().slice(0,100), vung = Object.hasOwn(AREAS,one(s.vung)) ? (one(s.vung) as Area) : null, to = (o: Record<string, string>) => { const u = new URLSearchParams(Object.entries({ nghe, vung: vung ?? '', tinh: province, ...o }).filter(([, v]) => v)); return `/lang-nghe${u.size ? `?${u}` : ''}`; };
  const rows = await db.query.villages.findMany({ orderBy: villages.name, with: { workshops: { where: eq(workshops.status, 'approved'), columns: { id: true, coverId: true, gallery: true, craft: true, province: true } } } });
  const all = rows.map(v => ({ ...v, workshops: v.workshops.filter(w => workshopMatchesVillage(v,w)) }));
  const regionOf = (v: {slug:string;province:string}): Region => VISIT[v.slug]?.r ?? (v.province==='Hà Nội' ? 'hanoi' : ['ma-chau','long-den-hoi-an','cam-ne'].includes(v.slug) ? 'hoian' : 'khac');
  const ks = [...new Set(all.map((v) => v.craft))], list = all.filter((v) => (!province || v.province===province) && (!isCraft(nghe) || v.craft === nghe) && (!vung || (vung==='hue' ? v.province==='Huế' : vung==='south' ? SOUTH.has(v.province) : regionOf(v)===vung))).sort((a, b) => b.workshops.length - a.workshops.length);
  const on = list.filter((v) => v.workshops.length), off = list.filter((v) => !v.workshops.length);
  return <main className="wrap"><Crumbs items={[[t('Trang chủ', 'Home'), '/'], [t('Làng nghề', 'Craft villages')]]} /><div className="head" style={{ paddingTop: 4 }}><h1>{t('Làng nghề Việt Nam', 'Craft villages of Vietnam')}</h1><p>{t('Phần lớn đồ thủ công sinh ra từ một làng. Chọn một làng để biết nghề ở đó và các xưởng đang làm.', 'Most handicrafts belong to a village. Choose one to learn about its craft and the workshops that still practise it.')}</p></div>
    <div className="acts" style={{marginBottom:12}}><Link className="btn alt" href="/lang-nghe/lich-trinh">{t('Tự lên lịch trình', 'Plan a trip')}</Link></div>
    <nav className="chips" aria-label={t('Theo vùng', 'By area')}><Link className="chip" href={to({ vung: '', tinh: '' })} aria-current={!vung && !province ? 'true' : undefined}>{t('Cả nước', 'All of Vietnam')}</Link>{(Object.keys(AREAS) as Area[]).map((r) => <Link key={r} className="chip" href={to({ vung: r, tinh: '' })} aria-current={r === vung ? 'true' : undefined}>{c(AREAS[r][0], AREAS[r][1])}</Link>)}</nav>
    <nav className="chips" aria-label={t('Theo nghề', 'By craft')} style={{ marginTop: 10, marginBottom: 20 }}><Link className="chip" href={to({ nghe: '' })} aria-current={!nghe ? 'true' : undefined}>{t('Mọi nghề', 'All crafts')}</Link>{ks.map((k) => <Link key={k} className="chip" href={to({ nghe: k })} aria-current={k === nghe ? 'true' : undefined}>{craftName(k)}</Link>)}</nav>
    <form action="/lang-nghe" className="row" style={{marginBottom:20,flexWrap:'wrap'}}>{nghe && <input type="hidden" name="nghe" value={nghe}/>}<label className="field grow" style={{maxWidth:320}}><span>{t('Tỉnh, thành phố','Province or city')}</span><select name="tinh" className="in" defaultValue={province}><option value="">{t('Tất cả tỉnh, thành phố','All provinces and cities')}</option>{[...new Set(all.map(v=>v.province))].sort((a,b)=>a.localeCompare(b,'vi')).map(p=><option key={p} value={p}>{p}</option>)}</select></label><button type="submit" className="btn alt">{t('Lọc','Filter')}</button></form>
    {!list.length && <p>{t('Chưa có làng nào khớp cả hai lựa chọn.', 'No village matches both choices yet.')}</p>}
    {on.length > 0 && <div className="sgrid">{on.map((v) => <Link key={v.id} className="sc" href={`/lang-nghe/${v.slug}`}><span className="im"><Photo id={villageWorkshopPhoto(v.workshops)} craft={v.craft} alt="" /></span><span className="tx"><h3>{v.name}</h3><span className="m">{craftName(v.craft)}, {v.province}</span><p>{c(v.about, v.aboutEn).split('\n')[0]}</p><span className="m">{t(`${v.workshops.length} xưởng trên CHẠM`, `${v.workshops.length} workshop${v.workshops.length > 1 ? 's' : ''} on CHẠM`)}</span></span></Link>)}</div>}
    {off.length > 0 && <section className="sec"><h2 style={{ marginBottom: 14 }}>{t('Các làng khác', 'More villages')}</h2><div className="agrid" style={{ gap: '18px 24px' }}>{off.map((v) => <Link key={v.id} className="ac row1" href={`/lang-nghe/${v.slug}`}><span className="im"><Photo craft={v.craft} alt="" /></span><h3>{v.name}</h3><span className="m">{craftName(v.craft)}, {v.province}</span><p>{c(v.about, v.aboutEn).split('\n')[0]}</p></Link>)}</div></section>}
    {!nghe && !vung && !province && <section className="sec" id="ban-do"><h2 style={{ marginBottom: 14 }}>{t('Bản đồ', 'Map')}</h2><p className="small muted">{t('Bản đồ chỉ hiện làng có tọa độ đã biết.', 'The map shows only villages with known coordinates.')}</p><VillageMap list={all} /></section>}</main>;
}
