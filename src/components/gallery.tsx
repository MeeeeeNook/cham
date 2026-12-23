'use client';
import { useState } from 'react';
/** Ảnh lớn và hàng ảnh nhỏ. Vuốt ngang cũng đổi ảnh. */
export function Gallery({ ids, alt }: { ids: string[]; alt: string }) {
  const [i, set] = useState(0), [x, setX] = useState(0);
  const go = (d: number) => set((n) => (n + d + ids.length) % ids.length);
  return <div className="gx"><img className="big" src={`/anh/${ids[i]}`} alt={alt} onTouchStart={(e) => setX(e.touches[0].clientX)} onTouchEnd={(e) => { const d = e.changedTouches[0].clientX - x; if (Math.abs(d) > 45) go(d < 0 ? 1 : -1); }} />
    {ids.length > 1 && <div className="ths">{ids.map((id, n) => <button key={id} type="button" aria-label={`${n + 1} / ${ids.length}`} aria-pressed={n === i} onClick={() => set(n)}><img src={`/anh/${id}`} alt="" loading="lazy" /></button>)}</div>}</div>;
}
