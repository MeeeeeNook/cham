'use client';
import { useF } from '@/components/lang';
import { useState } from 'react';
type D = { d: string; n: number };
/** Biểu đồ cột theo ngày, rê chuột hoặc chạm để xem từng ngày. */
export function ScanChart({ data }: { data: D[] }) {
  const { T, t } = useF();
  const [at, set] = useState<number | null>(null), W = 900, H = 240, B = 26, L = 34, max = Math.max(4, ...data.map((x) => x.n)), top = Math.ceil(max / 4) * 4;
  const w = (W - L) / data.length, y = (n: number) => 12 + (H - 12) * (1 - n / top), every = Math.ceil(data.length / 8), d = at === null ? null : data[at];
  const move = (e: React.PointerEvent<SVGSVGElement>) => { const r = e.currentTarget.getBoundingClientRect(), x = ((e.clientX - r.left) / r.width) * W - L; set(x < 0 ? null : Math.min(data.length - 1, Math.floor(x / w))); };
  return <div className="sc-wrap"><svg viewBox={`0 0 ${W} ${H + B}`} role="img" aria-label={t(`Lượt mở hộ chiếu theo ngày, tổng ${data.reduce((a, x) => a + x.n, 0)}`,`Passport openings per day, total ${data.reduce((a, x) => a + x.n, 0)}`)} onPointerMove={move} onPointerLeave={() => set(null)}>
    {[0, .25, .5, .75, 1].map((k) => <g key={k}><path d={`M${L} ${y(top * k)}H${W}`} stroke={k ? '#e6ebf5' : '#b9c3da'} /><text x={L - 8} y={y(top * k) + 4} textAnchor="end">{top * k}</text></g>)}
    {data.map((x, i) => <rect key={x.d} className="cb" style={{ animationDelay: `${i * 12}ms` }} x={L + i * w + w * .14} width={w * .72} y={y(x.n)} height={Math.max(0, H - y(x.n))} rx={Math.min(4, w * .2)} fill={at === null || at === i ? '#1a275e' : '#a9b7dc'} />)}
    {data.map((x, i) => i % every === 0 && <text key={x.d} x={L + i * w + w / 2} y={H + 19} textAnchor="middle">{x.d}</text>)}</svg>
    {d && <div className="tipx" style={{ left: `${((L + (at! + .5) * w) / W) * 100}%` }}><b>{T("{0} lượt", d.n)}</b>{d.d}</div>}</div>;
}
