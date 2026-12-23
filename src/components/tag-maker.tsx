'use client';
import { useState, type ReactNode } from 'react';
import { Stamp } from './icon';
import { useF } from './lang';
/** Chủ xưởng gõ tên món, thấy ngay tờ tem và trang khách sẽ xem. */
export function TagMaker({ qr }: { qr: ReactNode }) {
  const { T } = useF();
  const [n, setN] = useState(T("Bình gốm men lam")), [w, setW] = useState(T("Gốm nhà Thảo")), [m, setM] = useState(T("Đất sét, men tro")), [q, setQ] = useState(3);
  const a = n.trim() || T("Tên món đồ"), b = w.trim() || T("Tên xưởng");
  return <div className="maker"><div className="mf"><p className="b">{T("Gõ thử tên món của xưởng mình")}</p>
    <label>{T("Tên món")}<input className="in" value={n} maxLength={40} onChange={(e) => setN(e.target.value)} /></label><label>{T("Tên xưởng")}<input className="in" value={w} maxLength={30} onChange={(e) => setW(e.target.value)} /></label><label>{T("Chất liệu")}<input className="in" value={m} maxLength={50} onChange={(e) => setM(e.target.value)} /></label>
    <label>{T("Số chiếc")}<span className="stepper"><button type="button" aria-label={T("Bớt")} onClick={() => setQ(Math.max(1, q - 1))}>−</button><output>{q}</output><button type="button" aria-label={T("Thêm")} onClick={() => setQ(Math.min(6, q + 1))}>+</button></span></label></div>
    <div className="mo" aria-live="polite"><div className="labs">{Array.from({ length: q }, (_, i) => <div key={i} className="lab">{qr}<b>{a}</b><span>{T("Số {0}, {1}", i + 1, b)}</span></div>)}</div>
      <div className="pass"><span className="small muted">{T("Khách quét tem số {0} sẽ thấy", q)}</span><b>{a}</b><span className="stampbox"><Stamp top={T("XƯỞNG ĐÃ ĐÓNG DẤU")} bottom={T("CHẠM")} /></span><dl><dt>{T("Người làm")}</dt><dd>{b}</dd><dt>{T("Chất liệu")}</dt><dd>{m.trim() || T("Chưa ghi")}</dd><dt>{T("Chiếc thứ")}</dt><dd>{q}</dd></dl></div></div></div>;
}
