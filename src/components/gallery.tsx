'use client';
import { useRef, useState } from 'react';
import { useF } from './lang';
function useZoom() {
  const { t } = useF(), ref = useRef<HTMLDialogElement>(null), [photo, set] = useState({ id: '', alt: '' });
  return { open: (id: string, alt: string) => { set({ id, alt }); ref.current?.showModal(); }, box: <dialog ref={ref} className="zoom" aria-label={t('Xem ảnh phóng to', 'Enlarged photo')} onClick={(e) => { if (e.target === e.currentTarget) ref.current?.close(); }}><button type="button" className="zoom-close" aria-label={t('Đóng ảnh', 'Close photo')} onClick={() => ref.current?.close()} autoFocus><span aria-hidden="true">×</span></button>{photo.id && <img src={`/anh/${photo.id}`} alt={photo.alt} onClick={() => ref.current?.close()} />}</dialog> };
}
/** Ảnh lớn và hàng ảnh nhỏ. Bấm để phóng to, vuốt ngang để đổi ảnh. */
export function Gallery({ ids, alt }: { ids: string[]; alt: string }) {
  const { t } = useF(), [i, set] = useState(0), x = useRef(0), z = useZoom();
  const go = (d: number) => set((n) => (n + d + ids.length) % ids.length);
  return <div className={`gl ${ids.length > 1 ? 'mny' : ''}`}><button type="button" className="big" aria-label={t('Phóng to ảnh', 'Enlarge photo')} onClick={() => z.open(ids[i], alt)} onTouchStart={(e) => { x.current = e.touches[0].clientX; }} onTouchEnd={(e) => { const d = e.changedTouches[0].clientX - x.current; if (Math.abs(d) > 45) { e.preventDefault(); go(d < 0 ? 1 : -1); } }}><img src={`/anh/${ids[i]}`} alt={alt} /></button>
    {ids.length > 1 && <div className="th">{ids.map((id, n) => <button key={id} type="button" aria-label={`${n + 1} / ${ids.length}`} aria-pressed={n === i} onClick={() => set(n)}><img src={`/anh/${id}`} alt="" loading="lazy" /></button>)}</div>}{z.box}</div>;
}
export function PhotoWall({ ids }: { ids: string[] }) {
  const { t } = useF(), z = useZoom();
  return <><div className="pgal">{ids.map((id, i) => <button key={id} type="button" aria-label={t(`Xem ảnh ${i + 1}`, `View photo ${i + 1}`)} onClick={() => z.open(id, t(`Ảnh ${i + 1}`, `Photo ${i + 1}`))}><img src={`/anh/${id}`} alt="" loading="lazy" /></button>)}</div>{z.box}</>;
}
