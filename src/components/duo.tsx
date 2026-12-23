'use client';
import { useId, useRef, useState, useTransition, type RefObject } from 'react';
import { translate } from '@/actions/ai';
import { Voice } from './client';
import { useF } from './lang';
import { Flag } from './site-nav';
type D = { name: string; label: string; vi?: string; en?: string; area?: boolean; rows?: number; max?: number; optional?: boolean; hint?: string; ph?: string; phEn?: string; voice?: boolean };
/** Một ô tiếng Việt và một ô tiếng Anh cạnh nhau. Tên ô tiếng Anh là tên ô kia thêm "En". */
export function Duo({ name, label, vi, en, area, rows, max, optional, hint, ph, phEn, voice }: D) {
  const id = useId(), { t } = useF(), ref = useRef<HTMLInputElement & HTMLTextAreaElement>(null);
  const cell = (l: 'vi' | 'en') => { const k = l === 'vi' ? name : `${name}En`, p = { id: id + l, name: k, className: 'in', lang: l, 'aria-describedby': hint ? id + 'h' : undefined, defaultValue: (l === 'vi' ? vi : en) ?? '', placeholder: l === 'vi' ? ph : phEn, maxLength: max ? (l === 'vi' ? max : Math.round(max * 1.3)) : undefined, ...(l === 'vi' ? { 'data-tr': k } : { 'data-tren': name }) };
    return <div className="field"><label htmlFor={id + l} className="legend"><span className="grow">{label}{l === 'vi' && optional && <span className="muted" style={{ fontWeight: 400 }}> {t('(không bắt buộc)', '(optional)')}</span>}</span><span className="lg"><Flag l={l} />{l === 'vi' ? 'Tiếng Việt' : 'English'}</span></label><div className="inwrap">{area ? <textarea {...p} ref={l === 'vi' ? ref : undefined} rows={rows ?? 4} /> : <input {...p} ref={l === 'vi' ? ref : undefined} />}{l === 'vi' && voice && <Voice target={ref as RefObject<(HTMLInputElement & HTMLTextAreaElement) | null>} />}</div></div>; };
  return <div className="stack s"><div className="duo">{cell('vi')}{cell('en')}</div>{hint && <small id={id + "h"} className="hint">{hint}</small>}</div>;
}
/** Dịch giúp những ô tiếng Anh còn trống trong biểu mẫu. Người viết đọc lại rồi mới gửi. */
export function FillEn() {
  const { t } = useF(), at = useRef<HTMLDivElement>(null), [busy, start] = useTransition(), [msg, setMsg] = useState<[string, string]>(['', '']);
  return <div ref={at} className="stack s"><div className="row wrap"><button type="button" className="btn alt sm" disabled={busy} onClick={() => start(async () => {
    const f = at.current!.closest('form')!, src: Record<string, string> = {}, to: Record<string, HTMLInputElement> = {};
    f.querySelectorAll<HTMLInputElement>('[data-tr]').forEach((x, i) => { const en = f.querySelector<HTMLInputElement>(`[data-tren="${x.dataset.tr}"]`); if (x.value.trim() && en && !en.value.trim()) { src[`k${i}`] = x.value.trim(); to[`k${i}`] = en; } });
    const fd = new FormData(); fd.set('src', JSON.stringify(src)); const r = await translate(fd);
    if (r.error) return setMsg(['err', r.error]);
    for (const [k, v] of Object.entries(r.data ?? {})) if (v && to[k]) { to[k].value = v; to[k].dispatchEvent(new Event('input', { bubbles: true })); }
    setMsg(['ok', t(`Đã điền ${Object.keys(r.data ?? {}).length} ô tiếng Anh. Đọc lại giúp nhé, nhất là tên riêng và số đo.`, `Filled ${Object.keys(r.data ?? {}).length} English fields. Please read them over, especially names and sizes.`)]);
  })}>{busy ? t('Đang dịch…', 'Translating…') : t('Dịch giúp các ô tiếng Anh còn trống', 'Translate the empty English fields')}</button><a className="link small" href="https://translate.google.com/?sl=vi&tl=en" target="_blank" rel="noreferrer">{t('Mở Google Dịch', 'Open Google Translate')}</a></div>{msg[1] && <p className={`msg ${msg[0]}`} role="status">{msg[1]}</p>}</div>;
}
