import Link from 'next/link';
import QRCode from 'qrcode';
import { db, villages } from '@/db';
import { Print } from '@/components/client';
import { Crumbs } from '@/components/ui';
import { getF, meta } from '@/lib/lang';
import { siteUrl } from '@/lib/passport';
import { VISIT } from '@/lib/visit';
import { at, VN } from '@/lib/vn-path';
import type { SP } from '@/lib/query';
export const generateMetadata = meta('Lịch trình làng nghề', 'Craft village itinerary');
const MAX = 4;
export default async function Page({ searchParams }: { searchParams: SP }) {
  const { t, c, craftName } = await getF(), s = await searchParams;
  const all = await db.select({ slug: villages.slug, name: villages.name, province: villages.province, craft: villages.craft }).from(villages).orderBy(villages.name);
  const chosen = Array.isArray(s.lang) ? s.lang : s.lang ? [s.lang] : [];
  const wanted = new Set(chosen.filter(k => all.some(v => v.slug === k)));
  const over = wanted.size > MAX, selected = [...wanted].slice(0, MAX).map(k => all.find(v => v.slug === k)!);
  const qs = new URLSearchParams(); selected.forEach(v=>qs.append('lang',v.slug));
  const path = '/lang-nghe/lich-trinh?' + qs.toString();
  const qr = selected.length ? await QRCode.toString((await siteUrl()) + path, { type: 'svg', margin: 2, errorCorrectionLevel: 'M' }) : '';
  const points = selected.flatMap((v,i)=> VISIT[v.slug] ? [{ xy: at(...VISIT[v.slug].at), i:i+1, name:v.name }] : []);
  return <main className="wrap itinerary" style={{paddingBottom:40}}><style>{`
    .itinerary .it-options{display:grid;grid-template-columns:repeat(auto-fit,minmax(180px,1fr));gap:8px 16px;margin:14px 0}.itinerary .it-options label{display:flex;gap:8px;align-items:center;min-height:44px;font-size:14px}.itinerary .it-options input{width:20px;height:20px;flex:none;accent-color:var(--cham)}
    .itinerary .it-sheet{border:1px solid var(--line);border-radius:12px;padding:20px;margin-top:22px;display:grid;gap:16px}.itinerary .it-content{display:grid;gap:20px}.itinerary .it-content ol{padding-inline-start:1.5rem;margin:0;display:grid;gap:14px}.itinerary .it-content li{break-inside:avoid}.itinerary .it-map{max-width:260px;width:100%;justify-self:center}.itinerary .it-map svg{width:100%;height:auto}.itinerary .it-qr{width:27mm;height:27mm;flex:none}.itinerary .it-qr svg{width:100%;height:100%}
    @media(min-width:800px){.itinerary .it-content{grid-template-columns:260px 1fr;align-items:start}}
    @media print{@page{size:A4;margin:10mm}body{background:white;color:#000}.site .tbar,.site .bnav,.site footer,.site .tabs,.it-noprint{display:none!important}.itinerary{max-width:none!important;padding:0!important;margin:0!important;font-size:10.5pt}.itinerary .it-sheet{border:0;margin:0;padding:0;gap:8px}.itinerary .it-content{grid-template-columns:55mm 1fr;gap:10mm}.itinerary .it-map{width:55mm}.itinerary .it-content ol{gap:7px}.itinerary h1{font-size:21pt}.itinerary h2{font-size:13pt}.itinerary .it-qr{width:23mm;height:23mm}}
  `}</style>
    <div className="it-noprint"><Crumbs items={[[t('Làng nghề','Craft villages'),'/lang-nghe'],[t('Lịch trình','Itinerary')]]}/><div className="head"><h1>{t('Tự lên lịch trình làng nghề','Plan your craft village trip')}</h1><p>{t('Chọn tối đa bốn làng để in lịch trình hoặc gửi đường dẫn. Sắp xếp chuyến đi theo thời gian và đường đi thực tế của bạn.','Select up to four villages to print or share an itinerary. Arrange the actual route and dates for your trip.')}</p></div>
      <form action="/lang-nghe/lich-trinh"><fieldset style={{border:0,padding:0}}><legend className="b">{t('Chọn làng nghề','Choose villages')}</legend><div className="it-options">{all.map(v=><label key={v.slug}><input name="lang" type="checkbox" value={v.slug} defaultChecked={wanted.has(v.slug)}/><span>{v.name} <span className="small muted">({v.province})</span></span></label>)}</div></fieldset><button className="btn" type="submit">{t('Tạo lịch trình','Build itinerary')}</button></form>
      {over && <p className="msg warn" role="status">{t('Chỉ hiện bốn làng đầu tiên. Bỏ bớt lựa chọn rồi tạo lại nếu cần.','Only the first four villages are shown. Uncheck some choices to build a new itinerary.')}</p>}
      {selected.length>0 && <div className="acts" style={{marginTop:18}}><Print>{t('In hoặc lưu PDF','Print or save PDF')}</Print><Link className="btn alt" href={path}>{t('Đường dẫn lịch trình','Itinerary link')}</Link></div>}
    </div>
    {selected.length>0 && <article className="it-sheet"><div className="sh"><div><h1>{t('Lịch trình làng nghề','Craft village itinerary')}</h1><p className="small muted">{t('CHẠM · Gợi ý điểm dừng, chưa phải lịch đặt chỗ','CHẠM · Suggested stops, not reservations')}</p></div><div className="it-qr" role="img" aria-label={t('Mã QR mở lịch trình','QR code for itinerary')} dangerouslySetInnerHTML={{__html:qr}}/></div>
      <div className="it-content"><figure className="it-map"><svg viewBox="0 0 660 800" role="img" aria-label={t('Vị trí gần đúng của các làng trên bản đồ Việt Nam','Approximate village locations on a map of Vietnam')}><path d={VN} fill="#e8edf5" stroke="#9ca9bf" strokeWidth="2"/>{points.map(({xy:[x,y],i})=><g key={i}><circle cx={x} cy={y} r="13" fill="#202c59"/><text x={x} y={y+5} fill="#fff" fontSize="16" textAnchor="middle">{i}</text></g>)}</svg><figcaption className="small muted">{t('Vị trí gần đúng. Không phải bản đồ chỉ đường.','Approximate locations, not driving directions.')}</figcaption></figure>
        <ol>{selected.map(v=>{const plan=VISIT[v.slug];return <li key={v.slug}><h2>{v.name}</h2><p className="small muted">{craftName(v.craft)}, {v.province}</p>{plan?<><p>{c(...plan.how)}</p><p>{t('Nên dành: ','Allow: ')}{c(...plan.time)}. {c(...plan.best)}</p></>:<p>{t('Chưa có thông tin đi lại được kiểm tra. Hỏi trước người địa phương.','Travel details have not been verified. Check locally before going.')}</p>}<Link className="link small" href={'/lang-nghe/'+v.slug}>{t('Xem hồ sơ làng','Village profile')}</Link></li>})}</ol></div>
      <p className="small muted">{t('Khoảng cách, thời gian và giờ mở cửa có thể thay đổi. Hãy xác nhận thông tin trước khi đi.','Distances, times and opening hours may change. Please confirm before travelling.')}</p>
    </article>}
  </main>;
}
