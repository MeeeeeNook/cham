import { SCAN_METHODS, type ScanVia, type ScanProvenance, methodKey } from '@/lib/scan-attribution';
import type { F } from '@/lib/fmt';
import type { scanSummary } from '@/lib/stats';
type Summary = Awaited<ReturnType<typeof scanSummary>>;
export function scanMethod(via:ScanVia,provenance:ScanProvenance|null,t:F['t']) {
 const label=SCAN_METHODS[methodKey(via,provenance)]; return t(label[0],label[1]);
}
export function ScanAttribution({summary:s,demo,t,num}:{summary:Summary;demo:boolean;t:F['t'];num:F['num']}) {
 return <section className="panel stack s" data-scan-attribution>
  <h2>{t('Nguồn lượt mở hộ chiếu','Passport opening sources')}</h2>
  <div className="figs">{Object.entries(SCAN_METHODS).map(([k,label])=><div className="fig" data-scan-method={k} key={k}><b>{num(s[k as keyof typeof SCAN_METHODS])}</b><span>{t(label[0],label[1])}</span></div>)}</div>
  <p className="small muted">{t('QR / đường dẫn gồm mọi lượt mở không có xác thực NFC còn hiệu lực, kể cả gõ hoặc chia sẻ link. NFC đăng ký là bằng chứng xác thực số từ hồ sơ tem, không chứng minh chip vật lý đã được kiểm tra. NFC cũ chưa biết là mô phỏng hay đăng ký.','QR / link includes openings without a fresh NFC proof, including typed or shared links. Registered NFC means digital proof from the tag record; it does not prove a physical chip was tested. Legacy NFC may be either simulated or registered.')}</p>
  <p className="small muted" data-scan-context>{demo?t('Xưởng minh họa: toàn bộ số liệu của xưởng chỉ để xem thử.','Demo workshop: all its figures are illustrative.') : t(`Đã nhận diện thử nghiệm/minh họa: ${num(s.knownTest)}; chưa được đánh dấu là thử nghiệm: ${num(s.notFlagged)}; dữ liệu cũ chưa rõ bối cảnh: ${num(s.legacyContext)}. Không phải số khách hàng thật.`,`Identified test/demo: ${num(s.knownTest)}; not flagged as test: ${num(s.notFlagged)}; legacy context unknown: ${num(s.legacyContext)}. These are not verified customer counts.`)}</p>
 </section>;
}
