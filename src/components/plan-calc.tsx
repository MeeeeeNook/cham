'use client';
import { useState } from 'react';
import { FREE_PASSPORTS, money, num, PLANS, type Plan } from '@/lib/format';
/** Kéo số món một năm, xem gói nào đủ và mỗi món gánh bao nhiêu tiền. */
export function PlanCalc() {
  const [n, set] = useState(300), [nfc, setNfc] = useState(false);
  const k: Plan | null = n <= FREE_PASSPORTS && !nfc ? null : n <= PLANS.starter.limit && !nfc ? 'starter' : n <= PLANS.pro.limit ? 'pro' : 'export';
  const steps = [10, 50, 100, 200, 300, 500, 800, 1200, 2000, 3000, 5000, 8000], at = steps.indexOf(n);
  return <div className="cost"><div className="q"><label className="legend" htmlFor="pc">Một năm xưởng dán tem cho bao nhiêu món?</label><output htmlFor="pc">{num(n)} món</output><input id="pc" type="range" min={0} max={steps.length - 1} value={at} aria-valuetext={`${num(n)} món`} onChange={(e) => set(steps[+e.target.value])} />
    <label className="opt"><input type="checkbox" checked={nfc} onChange={(e) => setNfc(e.target.checked)} /><span><b className="b">Dùng tem NFC chống chép</b><br /><span className="small muted">Hợp với món giá cao. Chip từ 8.000 đ một tem.</span></span></label>
    <div className="ans" aria-live="polite">{k ? <><h3>Gói {PLANS[k].name}, khoảng {money(Math.round(PLANS[k].price / n / 100) * 100)} một món</h3><p>{money(PLANS[k].price)} một năm. Tem QR tự in, không tính thêm tiền.{nfc ? ' Tiền chip NFC tính riêng.' : ''}</p></> : <><h3>Chưa mất đồng nào</h3><p>{FREE_PASSPORTS} món đầu tiên miễn phí, không cần trả trước.</p></>}</div></div>
    <ul className="plans">{(Object.keys(PLANS) as Plan[]).map((x) => <li key={x} data-on={x === k || undefined}><b>{PLANS[x].name}</b><span className="pr">{money(PLANS[x].price)}</span><p>{{ starter: 'Tới 300 món một năm. Tem QR tự in.', pro: 'Tới 3.000 món một năm. Thêm tem NFC và cảnh báo tem bị chép.', export: 'Không giới hạn số món. Thêm tệp dữ liệu gửi nhà nhập khẩu.' }[x]}</p></li>)}</ul></div>;
}
