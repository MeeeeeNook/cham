'use client';
import { useRef, useState } from 'react';
import type { Credit } from '@/db';
import { useF } from './lang';
function useZoom() {
  const ref = useRef<HTMLDialogElement>(null), [id, set] = useState('');
  return { open: (x: string) => { set(x); ref.current?.showModal(); }, box: <dialog ref={ref} className="zoom" onClick={() => ref.current?.close()}>{id && <img src={`/anh/${id}`} alt="" />}</dialog> };
}
/** Ảnh lớn và hàng ảnh nhỏ. Bấm để phóng to, vuốt ngang để đổi ảnh. */
export function Gallery({ ids, alt, credits = {} }: { ids: string[]; alt: string; credits?: Record<string, Credit> }) {
  const { t } = useF(), [i, set] = useState(0), x = useRef(0), z = useZoom(), cr = credits[ids[i]];
  const go = (d: number) => set((n) => (n + d + ids.length) % ids.length);
  return <div className={`gl ${ids.length > 1 ? 'mny' : ''}`}><button type="button" className="big" aria-label={t('Phóng to ảnh', 'Enlarge photo')} onClick={() => z.open(ids[i])} onTouchStart={(e) => { x.current = e.touches[0].clientX; }} onTouchEnd={(e) => { const d = e.changedTouches[0].clientX - x.current; if (Math.abs(d) > 45) { e.preventDefault(); go(d < 0 ? 1 : -1); } }}><img src={`/anh/${ids[i]}`} alt={alt} /></button>
    {ids.length > 1 && <div className="th">{ids.map((id, n) => <button key={id} type="button" aria-label={`${n + 1} / ${ids.length}`} aria-pressed={n === i} onClick={() => set(n)}><img src={`/anh/${id}`} alt="" loading="lazy" /></button>)}</div>}{cr && <p className="crd">{t('Ảnh: ', 'Photo: ')}<a href={cr.url} target="_blank" rel="noreferrer">{cr.by}</a>, {cr.lic}</p>}{z.box}</div>;
}
export function PhotoWall({ ids }: { ids: string[] }) {
  const { t } = useF(), z = useZoom();
  return <><div className="pgal">{ids.map((id, i) => <button key={id} type="button" aria-label={t(`Xem ảnh ${i + 1}`, `View photo ${i + 1}`)} onClick={() => z.open(id)}><img src={`/anh/${id}`} alt="" loading="lazy" /></button>)}</div>{z.box}</>;
}
