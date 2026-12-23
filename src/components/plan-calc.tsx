'use client';
import { useF } from '@/components/lang';
import { useState } from 'react';
import { FREE_PASSPORTS, PLANS, type Plan } from '@/lib/format';
/** Kéo số món một năm, xem gói nào đủ và mỗi món gánh bao nhiêu tiền. */
export function PlanCalc() {
  const { T, num, money } = useF();
  const [n, set] = useState(300), [nfc, setNfc] = useState(false);
  const k: Plan | null = n <= FREE_PASSPORTS && !nfc ? null : n <= PLANS.starter.limit && !nfc ? 'starter' : n <= PLANS.pro.limit ? 'pro' : 'export';
  const steps = [10, 50, 100, 200, 300, 500, 800, 1200, 2000, 3000, 5000, 8000], at = steps.findLastIndex((x) => x <= n), type = (v: string) => set(Math.min(100000, Math.max(1, parseInt(v.replace(/\D/g, ''), 10) || 1)));
  return <div className="cost"><div className="q"><label className="legend" htmlFor="pc">{T("Một năm xưởng dán tem cho bao nhiêu món?")}</label><div className="row"><input className="in num" style={{ width: 130, fontWeight: 700, fontSize: 22 }} inputMode="numeric" key={n} defaultValue={num(n)} aria-label={T("Số món một năm")} onBlur={(e) => type(e.target.value)} onKeyDown={(e) => e.key === 'Enter' && type(e.currentTarget.value)} /><span>{T("món")}</span></div><input id="pc" type="range" min={0} max={steps.length - 1} value={Math.max(0, at)} aria-valuetext={T("{0} món", num(n))} onChange={(e) => set(steps[+e.target.value])} />
    <label className="opt"><input type="checkbox" checked={nfc} onChange={(e) => setNfc(e.target.checked)} /><span><b className="b">{T("Dùng tem NFC")}</b><br /><span className="small muted">{T("Hợp với món giá cao. Chip từ 8.000 đ một tem.")}</span></span></label>
    <div className="ans" aria-live="polite">{k ? <><h3>{T("Gói {0}, khoảng {1} một món", PLANS[k].name, money(Math.round(PLANS[k].price / n / 100) * 100))}</h3><p>{T("{0} một năm. Tem QR tự in, không tính thêm tiền.", money(PLANS[k].price))}{nfc ? T(" Tiền chip NFC tính riêng.") : ''}</p></> : <><h3>{T("Chưa mất đồng nào")}</h3><p>{T("{0} món đầu tiên miễn phí, không cần trả trước.", FREE_PASSPORTS)}</p></>}</div></div>
    <ul className="plans">{(Object.keys(PLANS) as Plan[]).map((x) => <li key={x} data-on={x === k || undefined}><b>{PLANS[x].name}</b><span className="pr">{money(PLANS[x].price)}</span><p>{{ starter: T("Tới 300 món một năm. Tem QR tự in."), pro: T("Tới 3.000 món một năm. Gắn được chip NFC, mỗi lần chạm ra một mã mới."), export: T("Không giới hạn số món. Thêm tệp dữ liệu gửi nhà nhập khẩu.") }[x]}</p></li>)}</ul></div>;
}
