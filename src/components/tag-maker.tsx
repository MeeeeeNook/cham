'use client';
import { useState, type ReactNode } from 'react';
import { Stamp } from './icon';
/** Chủ xưởng gõ tên món, thấy ngay tờ tem và trang khách sẽ xem. */
export function TagMaker({ qr }: { qr: ReactNode }) {
  const [n, setN] = useState('Bình gốm men lam'), [w, setW] = useState('Gốm nhà Thảo'), [m, setM] = useState('Đất sét, men tro'), [q, setQ] = useState(3);
  const a = n.trim() || 'Tên món đồ', b = w.trim() || 'Tên xưởng';
  return <div className="maker"><div className="mf"><p className="b">Gõ thử tên món của xưởng mình</p>
    <label>Tên món<input className="in" value={n} maxLength={40} onChange={(e) => setN(e.target.value)} /></label><label>Tên xưởng<input className="in" value={w} maxLength={30} onChange={(e) => setW(e.target.value)} /></label><label>Chất liệu<input className="in" value={m} maxLength={50} onChange={(e) => setM(e.target.value)} /></label>
    <label>Số chiếc<span className="stepper"><button type="button" aria-label="Bớt" onClick={() => setQ(Math.max(1, q - 1))}>−</button><output>{q}</output><button type="button" aria-label="Thêm" onClick={() => setQ(Math.min(6, q + 1))}>+</button></span></label></div>
    <div className="mo" aria-live="polite"><div className="labs">{Array.from({ length: q }, (_, i) => <div key={i} className="lab">{qr}<b>{a}</b><span>Số {i + 1}, {b}</span></div>)}</div>
      <div className="pass"><span className="small muted">Khách quét tem số {q} sẽ thấy</span><b>{a}</b><span className="stampbox"><Stamp top="XƯỞNG ĐÃ ĐÓNG DẤU" bottom="CHẠM" /></span><dl><dt>Người làm</dt><dd>{b}</dd><dt>Chất liệu</dt><dd>{m.trim() || 'Chưa ghi'}</dd><dt>Chiếc thứ</dt><dd>{q}</dd></dl></div></div></div>;
}
