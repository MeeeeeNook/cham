'use client';
import { useF } from '@/components/lang';
import { useEffect, useRef, useState } from 'react';
type V = { name: string; summary: string; materials: string; technique: string; story: string; images: string[]; steps: { t: string; d: string; i: string }[] };
/** Bản xem trước cập nhật ngay khi gõ. Chỉ hiện trên màn hình rộng. */
export function FormPreview() {
  const { T } = useF();
  const at = useRef<HTMLElement>(null), [v, set] = useState<V | null>(null);
  useEffect(() => {
    const f = at.current?.closest('.editor')?.querySelector('form'); if (!f) return;
    const read = () => { const d = new FormData(f), g = (k: string) => String(d.get(k) ?? ''), a = (k: string) => d.getAll(k).map(String); set({ name: g('name'), summary: g('summary'), materials: g('materials'), technique: g('technique'), story: g('story'), images: a('images'), steps: a('step_title').map((t, i) => ({ t, d: a('step_detail')[i] ?? '', i: a('step_image')[i] ?? '' })).filter((s) => s.t || s.i) }); };
    read(); f.addEventListener('input', read); const mo = new MutationObserver(read); mo.observe(f, { childList: true, subtree: true });
    return () => { f.removeEventListener('input', read); mo.disconnect(); };
  }, []);
  return <aside ref={at} className="pview" aria-label={T("Xem trước")}><p className="b">{T("Khách sẽ thấy thế này")}</p><div className="pv">{v?.images[0] ? <img src={`/anh/${v.images[0]}`} alt="" /> : <div className="ph0">{T("Ảnh đầu tiên hiện ở đây")}</div>}<div className="pvb"><h3>{v?.name || T("Tên sản phẩm")}</h3>{v?.summary && <p>{v.summary}</p>}<dl>{v?.materials && <><dt>{T("Chất liệu")}</dt><dd>{v.materials}</dd></>}{v?.technique && <><dt>{T("Kỹ thuật")}</dt><dd>{v.technique}</dd></>}</dl>{v?.story && <p className="st">{v.story}</p>}{!!v?.steps.length && <ol>{v.steps.map((s, i) => <li key={i}>{s.i ? <img src={`/anh/${s.i}`} alt="" /> : <span>{i + 1}</span>}<b>{s.t || T("Bước {0}", i + 1)}</b></li>)}</ol>}</div></div></aside>;
}
