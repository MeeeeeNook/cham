'use client';
import { useState } from 'react';
import { useF } from './lang';
/** Khung điện thoại chứa ảnh chụp màn hình thật của web, tự đổi theo tiếng đang xem. */
export function Phone({ n, alt = '', eager, className = '' }: { n: string; alt?: string; eager?: boolean; className?: string }) {
  const { lang } = useF();
  return <span className={`g-ph ${className}`}><img src={`/man/${n}-${lang}.webp`} width={600} height={1298} alt={alt} loading={eager ? 'eager' : 'lazy'} decoding="async" /></span>;
}
export type WalkStep = { n: string; h: string; p: string; who?: string };
/** Đi từng bước qua sản phẩm. Máy tính: danh sách bên trái, màn hình bên phải. Điện thoại: vuốt ngang. */
export function Walk({ items, label }: { items: WalkStep[]; label: string }) {
  const { t } = useF(), [i, set] = useState(0), x = items[i], y = items[i + 1];
  return <div className="g-wk" role="group" aria-label={label}>
    <ol className="g-wl">{items.map((s, k) => <li key={s.n} data-on={k === i || undefined}><button type="button" aria-expanded={k === i} onClick={() => set(k)}><i>{k + 1}</i><span><b>{s.h}</b>{s.who && <small>{s.who}</small>}</span></button>{k === i && <p>{s.p}</p>}</li>)}</ol>
    <div className="g-ws"><Phone key={x.n} n={x.n} alt={x.h} className="on" />{y ? <button type="button" className="g-wn" onClick={() => set(i + 1)} aria-label={t(`Bước sau: ${y.h}`, `Next: ${y.h}`)}><Phone n={y.n} /></button> : <button type="button" className="g-wn" onClick={() => set(0)} aria-label={t('Xem lại từ đầu', 'Start again')}><Phone n={items[0].n} /></button>}</div>
    <ol className="g-wm">{items.map((s, k) => <li key={s.n}><Phone n={s.n} alt={s.h} /><span><small>{k + 1}/{items.length}{s.who ? `, ${s.who}` : ''}</small><b>{s.h}</b><span>{s.p}</span></span></li>)}</ol>
  </div>;
}
