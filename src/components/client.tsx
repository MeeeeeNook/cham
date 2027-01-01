'use client';
import Link from 'next/link';
import { usePathname, useRouter } from 'next/navigation';
import { createContext, useContext, useEffect, useId, useRef, useState, useTransition, type FormEvent, type ReactNode } from 'react';
import type { Result } from '@/lib/act';
import { Icon } from './icon';
import { useF } from './lang';

type Action = (fd: FormData) => Promise<Result>;
const Busy = createContext(false);

export function Back({ href }: { href: string }) {
  const { t } = useF();
  const router = useRouter();
  return <Link className="ic" href={href} aria-label={t('Quay lại', 'Back')} onClick={(e) => { if (window.history.length > 1 && document.referrer.startsWith(location.origin)) { e.preventDefault(); router.back(); } }}><Icon n="back" /></Link>;
}
const DRAFT = 'cham_nhap:';
type Kept = { at: number; v: [string, number, string][] };
const typed = (f: HTMLFormElement) => { const n: Record<string, number> = {}; return [...f.querySelectorAll<HTMLInputElement | HTMLTextAreaElement | HTMLSelectElement>('input[name]:not([type=hidden]):not([type=file]):not([type=checkbox]):not([type=radio]):not([type=password]),textarea[name],select[name]')].map((el) => { const i = (n[el.name] ??= 0); n[el.name]++; return [el, el.name, i] as const; }); };
/** Tự giữ chữ đang gõ trên máy, lỡ thoát ra vẫn lấy lại được. Ảnh không giữ. */
function Keep({ k }: { k: string }) {
  const { t, when } = useF(), at = useRef<HTMLDivElement>(null), [old, setOld] = useState<Kept | null>(null);
  useEffect(() => {
    const f = at.current?.closest('form'); if (!f) return;
    const start = JSON.stringify(typed(f).map(([el, n, i]) => [n, i, el.value]));
    try { const o = JSON.parse(localStorage.getItem(DRAFT + k) ?? 'null') as Kept | null; if (o && Date.now() - o.at < 14 * 864e5 && JSON.stringify(o.v) !== start) setOld(o); else if (o) localStorage.removeItem(DRAFT + k); } catch { /* máy chặn lưu */ }
    let w: ReturnType<typeof setTimeout>;
    const save = () => { clearTimeout(w); w = setTimeout(() => { const v = typed(f).map(([el, n, i]) => [n, i, el.value] as [string, number, string]); try { if (JSON.stringify(v) !== start) localStorage.setItem(DRAFT + k, JSON.stringify({ at: Date.now(), v })); } catch { /* máy chặn lưu */ } }, 600); };
    f.addEventListener('input', save);
    return () => { clearTimeout(w); f.removeEventListener('input', save); };
  }, [k]);
  const drop = () => { try { localStorage.removeItem(DRAFT + k); } catch { /* bỏ qua */ } setOld(null); };
  const back = () => {
    const f = at.current!.closest('form')!;
    for (const [el, n, i] of typed(f)) { const v = old!.v.find((x) => x[0] === n && x[1] === i); if (!v || el.value === v[2]) continue; Object.getOwnPropertyDescriptor(Object.getPrototypeOf(el), 'value')!.set!.call(el, v[2]); el.dispatchEvent(new Event(el.tagName === 'SELECT' ? 'change' : 'input', { bubbles: true })); }
    setOld(null);
  };
  return <div ref={at} style={old ? undefined : { display: 'none' }}>{old && <div className="msg info between"><span>{t(`Còn bản gõ dở lúc ${when(new Date(old.at))}, chưa lưu.`, `You have unsaved text from ${when(new Date(old.at))}.`)}</span><span className="row"><button type="button" className="btn sm" onClick={back}>{t('Lấy lại', 'Restore')}</button><button type="button" className="btn alt sm" onClick={drop}>{t('Bỏ', 'Discard')}</button></span></div>}</div>;
}
export function Form({ action, children, className = 'stack', reset, onDone, hidden, keep }: { action: Action; children: ReactNode; className?: string; reset?: boolean; onDone?: (r: Result) => void; hidden?: Record<string, string>; keep?: string }) {
  const { t } = useF();
  const [res, setRes] = useState<Result>({});
  const [busy, start] = useTransition();
  const box = useRef<HTMLDivElement>(null);
  function submit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    if (busy) return;
    const form = e.currentTarget;
    const fd = new FormData(form, (e.nativeEvent as SubmitEvent).submitter);
    setRes({});
    const clean = () => { if (keep) try { localStorage.removeItem(DRAFT + keep); } catch { /* bỏ qua */ } };
    start(async () => {
      try {
        const r = (await action(fd)) ?? {};
        setRes(r);
        if (r.error) requestAnimationFrame(() => box.current?.scrollIntoView({ block: 'center', behavior: 'smooth' }));
        else { clean(); if (reset) form.reset(); onDone?.(r); }
      } catch (err) {
        if (err && typeof err === 'object' && 'digest' in err) { if (String(err.digest).startsWith('NEXT_REDIRECT')) clean(); throw err; }
        setRes({ error: t('Mất kết nối nên chưa gửi được. Kiểm tra mạng rồi bấm lại.', 'You are offline, so nothing was sent. Check your connection and try again.') });
      }
    });
  }
  return (
    <Busy.Provider value={busy}>
      <form method="post" onSubmit={submit} className={className} noValidate>
        {hidden && Object.entries(hidden).map(([k, v]) => <input key={k} type="hidden" name={k} value={v} />)}
        {keep && <Keep k={keep} />}{children}
        <div ref={box} aria-live="polite" style={{ display: res.error || res.ok ? 'block' : 'none' }}>{res.error ? <p className="msg err">{res.error}</p> : res.ok ? <p className="msg ok">{res.ok}</p> : null}</div>
      </form>
    </Busy.Provider>
  );
}
export function Submit({ children, className = 'btn full', busy: text, name, value, disabled }: { children: ReactNode; className?: string; busy?: string; name?: string; value?: string; disabled?: boolean }) {
  const { t } = useF();
  const busy = useContext(Busy);
  return <button className={className} disabled={busy || disabled} name={name} value={value}>{busy ? text ?? t('Đang gửi…', 'Sending…') : children}</button>;
}
/** Nút làm một việc. `sure` là câu hỏi lại trước khi làm, `why` thì có thêm ô ghi lý do. */
export function ActButton({ action, hidden, children, className = 'btn full', label, sure, why }: { action: Action; hidden: Record<string, string>; children: ReactNode; className?: string; label?: string; sure?: string; why?: string }) {
  const { t } = useF();
  const [busy, start] = useTransition();
  const [err, setErr] = useState(''), [ok, setOk] = useState('');
  const ask = useRef<HTMLDialogElement>(null), note = useRef<HTMLTextAreaElement>(null);
  const go = () => { setErr(''); setOk(''); start(async () => { const fd = new FormData(); Object.entries(hidden).forEach(([k, v]) => fd.set(k, v)); if (note.current?.value) fd.set('note', note.current.value); const r = await action(fd); if (r?.error) setErr(r.error); else { ask.current?.close(); if (r?.ok) { setOk(r.ok); setTimeout(() => setOk(''), 4000); } } }); };
  return (
    <>
      <button type="button" className={className} disabled={busy} aria-label={label} onClick={() => (sure || why ? ask.current?.showModal() : go())}>{children}</button>
      {(sure || why) && <dialog ref={ask} className="sheet" onClick={(e) => { if (e.target === ask.current) ask.current?.close(); }}><div className="stack"><h2>{children}</h2>{sure && <p>{sure}</p>}{why && <label className="field"><span>{why}</span><textarea ref={note} className="in" rows={3} maxLength={500} /></label>}{err && <p className="msg err" role="alert">{err}</p>}<div className="acts"><button type="button" className={className.includes('bad') ? 'btn bad' : 'btn'} disabled={busy} onClick={go}>{children}</button><button type="button" className="btn alt" onClick={() => ask.current?.close()}>{t('Thôi', 'Cancel')}</button></div></div></dialog>}
      {err && !sure && !why && <p className="msg err" role="alert">{err}</p>}{ok && <p className="toast" role="status">{ok}</p>}
    </>
  );
}
export function Sheet({ trigger, title, children, className = 'btn alt full', label }: { trigger: ReactNode; title: string; children: ReactNode; className?: string; label?: string }) {
  const { t } = useF();
  const ref = useRef<HTMLDialogElement>(null);
  const [open, setOpen] = useState(false);
  const path = usePathname();
  useEffect(() => { ref.current?.close(); }, [path]);
  return (
    <>
      <button type="button" className={className} aria-label={label} onClick={() => { setOpen(true); ref.current?.showModal(); }}>{trigger}</button>
      <dialog ref={ref} className="sheet" onClose={() => setOpen(false)} onClick={(e) => { if (e.target === ref.current) ref.current?.close(); }}>
        {open && <div><div className="between"><h2>{title}</h2><button type="button" className="ic" aria-label={t('Đóng', 'Close')} onClick={() => ref.current?.close()}><Icon n="cross" /></button></div>{children}</div>}
      </dialog>
    </>
  );
}
export function Field({ label, name, hint, area, optional, voice, ...p }: { label: string; name: string; hint?: string; area?: boolean; optional?: boolean; voice?: boolean } & Omit<React.InputHTMLAttributes<HTMLInputElement>, 'name'> & { rows?: number }) {
  const { t } = useF();
  const id = useId();
  const ref = useRef<HTMLInputElement & HTMLTextAreaElement>(null);
  const common = { id, name, className: 'in', 'aria-describedby': hint ? id + 'h' : undefined } as const;
  const { rows, ...rest } = p;
  return (
    <div className="field">
      <label htmlFor={id} className="legend">{label}{optional && <span className="muted" style={{ fontWeight: 400 }}> {t('(không bắt buộc)', '(optional)')}</span>}</label>
      <div className="inwrap">
        {area ? <textarea ref={ref} {...common} rows={rows ?? 4} {...(rest as object)} /> : <input ref={ref} {...common} {...rest} />}
        {voice && <Voice target={ref} />}
      </div>
      {hint && <small id={id + 'h'}>{hint}</small>}
    </div>
  );
}
export function Password({ label, name, hint, autoComplete }: { label: string; name: string; hint?: string; autoComplete: string }) {
  const { t } = useF();
  const id = useId();
  const [show, setShow] = useState(false);
  return (
    <div className="field"><label htmlFor={id} className="legend">{label}</label>
      <div className="inwrap"><input id={id} name={name} className="in" type={show ? 'text' : 'password'} autoComplete={autoComplete} autoCapitalize="none" style={{ paddingRight: 64 }} />
        <button type="button" className="ic small b" style={{ width: 56 }} onClick={() => setShow(!show)} aria-pressed={show}>{show ? t('Ẩn', 'Hide') : t('Hiện', 'Show')}</button></div>
      {hint && <small>{hint}</small>}</div>
  );
}
export function Select({ label, name, options, hint, empty, ...p }: { label: string; name: string; options: Record<string, string> | string[]; hint?: string; empty?: string } & Omit<React.SelectHTMLAttributes<HTMLSelectElement>, 'name'>) {
  const id = useId();
  const list = Array.isArray(options) ? options.map((o) => [o, o]) : Object.entries(options);
  return (
    <div className="field"><label htmlFor={id} className="legend">{label}</label>
      <select id={id} name={name} className="in" {...p}>{empty != null && <option value="">{empty}</option>}{list.map(([k, v]) => <option key={k} value={k}>{v}</option>)}</select>
      {hint && <small>{hint}</small>}</div>
  );
}

/* ---------- Nói thành chữ ---------- */
type Rec = { lang: string; interimResults: boolean; continuous: boolean; start(): void; stop(): void; onresult: (e: { results: ArrayLike<ArrayLike<{ transcript: string }>> }) => void; onend: () => void; onerror: () => void };
export function Voice({ target }: { target: React.RefObject<(HTMLInputElement & HTMLTextAreaElement) | null> }) {
  const { t } = useF();
  const [on, setOn] = useState(false);
  const [has, setHas] = useState(false);
  const rec = useRef<Rec | null>(null);
  useEffect(() => { setHas('SpeechRecognition' in window || 'webkitSpeechRecognition' in window); return () => rec.current?.stop(); }, []);
  if (!has) return null;
  function toggle() {
    if (on) return rec.current?.stop();
    const w = window as unknown as Record<string, new () => Rec>;
    const r = new (w.SpeechRecognition ?? w.webkitSpeechRecognition)();
    const el = target.current!;
    const base = el.value ? el.value.trimEnd() + ' ' : '';
    r.lang = 'vi-VN'; r.interimResults = true; r.continuous = true;
    r.onresult = (e) => { el.value = base + Array.from(e.results).map((x) => x[0].transcript).join(' ').replace(/\s+/g, ' ').trim(); };
    r.onend = r.onerror = () => setOn(false);
    rec.current = r; r.start(); setOn(true);
  }
  return <button type="button" className="ic" onClick={toggle} aria-pressed={on} aria-label={on ? t('Dừng ghi', 'Stop') : t('Nói để nhập', 'Speak to type')} style={on ? { background: 'var(--son)', color: '#fff' } : { color: 'var(--cham-m)' }}><Icon n="mic" /></button>;
}

/* ---------- Ảnh ---------- */
export async function shrink(file: File, max = 1400): Promise<Blob> {
  const url = URL.createObjectURL(file);
  try {
    const img = new Image();
    img.src = url;
    await img.decode().catch(() => { throw new Error(/hei[cf]$/i.test(file.name) || /hei[cf]/i.test(file.type) ? 'heic' : 'broken'); });
    const k = Math.min(1, max / Math.max(img.naturalWidth, img.naturalHeight));
    const c = document.createElement('canvas');
    c.width = Math.round(img.naturalWidth * k); c.height = Math.round(img.naturalHeight * k);
    const g = c.getContext('2d')!;
    g.fillStyle = '#fff'; g.fillRect(0, 0, c.width, c.height); g.drawImage(img, 0, 0, c.width, c.height);
    return await new Promise((ok, no) => c.toBlob((b) => (b ? ok(b) : no(new Error('toBlob'))), 'image/jpeg', 0.82));
  } finally { URL.revokeObjectURL(url); }
}
/** Nói rõ vì sao ảnh không lên được. */
export const photoError = (e: unknown, t: (a: string, b: string) => string) => {
  const m = e instanceof Error ? e.message : '';
  if (m === 'heic') return t('Máy này không đọc được ảnh HEIC của iPhone. Mở ảnh, chụp màn hình rồi chọn lại, hoặc đổi sang JPG.', 'This device cannot read iPhone HEIC photos. Take a screenshot of it, or save it as JPG first.');
  if (m === 'broken') return t('Tệp này không phải ảnh, hoặc ảnh bị hỏng. Chọn ảnh JPG hay PNG khác.', 'This file is not a photo, or it is damaged. Pick another JPG or PNG.');
  return e instanceof Error && e.name === 'Error' && m.length > 12 ? m : t('Chưa tải được ảnh. Kiểm tra mạng rồi thử lại.', 'The photo did not upload. Check your connection and try again.');
};
export function Images({ name, initial = [], max = 6, label, hint, keep, wide, onUploadingChange }: { name: string; initial?: string[]; max?: number; label: string; hint?: string; keep?: boolean; wide?: boolean; onUploadingChange?: (uploading: boolean) => void }) {
  const { t } = useF();
  const [ids, setIds] = useState(initial);
  const [busy, setBusy] = useState(0);
  const [err, setErr] = useState('');
  async function add(files: FileList | null) {
    if (!files) return;
    setErr('');
    const pick = [...files].slice(0, max - ids.length);
    setBusy(pick.length);
    if (pick.length) onUploadingChange?.(true);
    for (const f of pick) {
      try {
        const r = await fetch('/api/anh', { method: 'POST', body: await shrink(f), headers: { 'Content-Type': 'image/jpeg' } });
        const j = await r.json();
        if (!r.ok) throw new Error(j.error);
        setIds((v) => [...v, j.id]);
      } catch (e) { setErr(photoError(e, t)); }
      setBusy((n) => n - 1);
    }
    onUploadingChange?.(false);
  }
  return (
    <div className={keep ? 'shot' : 'field'}>{keep ? !ids.length && <input type="hidden" name={name} value="" /> : <span>{label}</span>}
      <div className={wide ? 'pics wide' : 'pics'}>
        {ids.map((id) => <div key={id}><img src={`/anh/${id}`} alt="" /><input type="hidden" name={name} value={id} /><button type="button" className="x" aria-label={t('Bỏ ảnh này', 'Remove this photo')} onClick={() => setIds(ids.filter((x) => x !== id))}>×</button></div>)}
        {ids.length < max && <label className={`add ${busy ? 'busy' : ''}`}><Icon n="camera" />{busy ? t('Đang tải…', 'Uploading…') : keep ? label : t('Thêm ảnh', 'Add photo')}<input type="file" accept="image/*" multiple={max > 1} className="sr" disabled={busy > 0} onChange={(e) => { add(e.target.files); e.target.value = ''; }} /></label>}
      </div>
      {err && <p className="msg err">{err}</p>}{hint && <small>{hint}</small>}</div>
  );
}

/* ---------- Linh tinh ---------- */
export function Copy({ text, children, className = 'btn alt sm' }: { text: string; children?: ReactNode; className?: string }) {
  const { t } = useF();
  const [done, setDone] = useState(false);
  return <button type="button" className={className} onClick={async () => { try { await navigator.clipboard.writeText(text); } catch { prompt('Chép nội dung này:', text); } setDone(true); setTimeout(() => setDone(false), 1800); }}>{done ? t('Đã chép', 'Copied') : children ?? t('Chép', 'Copy')}</button>;
}
export function Share({ title, path, className = 'ic', children }: { title: string; path?: string; className?: string; children?: ReactNode }) {
  const { t } = useF();
  const [done, setDone] = useState(false);
  return <button type="button" className={className} aria-label={t('Chia sẻ', 'Share')} onClick={async () => {
    const url = path ? new URL(path, location.origin).href : location.href.split('?')[0];
    if (navigator.share) { try { await navigator.share({ title, url }); } catch {} return; }
    await navigator.clipboard?.writeText(url); setDone(true); setTimeout(() => setDone(false), 1800);
  }}>{done ? <span className="small b">{t('Đã chép', 'Copied')}</span> : children ?? <Icon n="share" />}</button>;
}
export function Tabs({ items, label }: { items: { href: string; icon: string; text: string; main?: boolean; badge?: number; exact?: boolean }[]; label: string }) {
  const path = usePathname(), hit = (h: string) => path === h || path.startsWith(h + '/');
  // Hai mục lồng nhau (Kho và Quét) thì chỉ sáng mục khớp dài nhất.
  const best = items.filter((t) => (t.exact ? path === t.href : hit(t.href))).sort((a, b) => b.href.length - a.href.length)[0]?.href;
  return (
    <nav className="tabs" aria-label={label}>
      {items.map((t) => { const on = t.href === best; return (
        <Link key={t.href} href={t.href} className={t.main ? 'main' : undefined} aria-current={on ? 'page' : undefined}><i style={{ fontStyle: 'normal' }}><Icon n={t.icon} s={t.main ? 27 : 23} /></i>{t.text}{!!t.badge && <span className="dot">{t.badge > 99 ? '99+' : t.badge}</span>}</Link>); })}
    </nav>
  );
}
/** Ghi nhận một lượt quét sau khi trang hiện ra. */
/** Báo lượt quét rồi hiện tổng số. Trang tự biết được mở từ đâu: thẻ NFC có dấu riêng trong đường dẫn, mở thẳng từ ngoài vào là quét QR, bấm link trong web thì không tính. */
export function ScanCount({ code, k, c, n, nfc }: { code: string; k?: string; c?: boolean; n: number; nfc: number }) {
  const { t } = useF(), [s, set] = useState<{ n: number; nfc: number; via?: 'qr' | 'nfc' }>({ n, nfc });
  useEffect(() => {
    const e = performance.getEntriesByType('navigation')[0] as PerformanceNavigationTiming | undefined, q = new URLSearchParams(location.search), here = !!e && new URL(e.name).pathname === location.pathname;
    if (here && e.type !== 'navigate') return;
    const cam = q.has('q'), out = here && !document.referrer.startsWith(location.origin) && !q.has('s') && !q.has('chu');
    if (!c && !k && !cam && !out) return;
    fetch('/api/quet', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ code, k, c }), keepalive: true }).then((r) => (r.status === 200 ? r.json() : null)).then((r) => r && set(r)).catch(() => {});
  }, [code, k, c]);
  return <>{s.via && <div><dt>{t('Bạn vừa', 'You just')}</dt><dd>{s.via === 'nfc' ? t('Chạm thẻ NFC', 'Tapped the NFC tag') : t('Quét mã QR', 'Scanned the QR code')}</dd></div>}<div><dt>{t('Đã quét', 'Scanned')}</dt><dd className="num">{s.n ? t(`${s.n} lần`, s.n === 1 ? 'once' : `${s.n} times`) : t('Chưa có lần nào', 'Not yet')}{s.nfc > 0 && s.n > s.nfc ? t(`, ${s.nfc} lần bằng NFC`, `, ${s.nfc} by NFC`) : ''}</dd></div></>;
}
export function Print({ children }: { children?: ReactNode } = {}) { const { t } = useF(); return <button className="btn" type="button" onClick={() => window.print()}>{children ?? t('In tem', 'Print tags')}</button>; }
type StepRow = { title: string; detail: string; image?: string; titleEn?: string; detailEn?: string };
export function StepsEditor({ initial }: { initial: StepRow[] }) {
  const { t } = useF();
  const [rows, setRows] = useState(() => (initial.length ? initial : [{ title: '', detail: '' } as StepRow]).map((r, i) => ({ ...r, k: i })));
  const next = useRef(rows.length);
  const move = (i: number, d: number) => setRows((v) => { const a = [...v]; [a[i], a[i + d]] = [a[i + d], a[i]]; return a; });
  return (
    <div className="stack">
      {rows.map((r, i) => <div key={r.k} className="stepbox"><div className="between"><b>{t(`Bước ${i + 1}`, `Step ${i + 1}`)}</b><span className="row" style={{ gap: 2 }}>{i > 0 && <button type="button" className="ic" aria-label={t('Lên trên', 'Move up')} onClick={() => move(i, -1)}><span style={{ rotate: '-90deg', display: 'grid' }}><Icon n="next" s={17} /></span></button>}{i < rows.length - 1 && <button type="button" className="ic" aria-label={t('Xuống dưới', 'Move down')} onClick={() => move(i, 1)}><span style={{ rotate: '90deg', display: 'grid' }}><Icon n="next" s={17} /></span></button>}{rows.length > 1 && <button type="button" className="ic" aria-label={t('Bỏ bước này', 'Remove this step')} onClick={() => setRows(rows.filter((x) => x.k !== r.k))}><Icon n="cross" s={17} /></button>}</span></div>
        <div className="stepx"><Images name="step_image" max={1} keep label={t('Ảnh bước này', 'Photo')} initial={r.image ? [r.image] : []} /><div className="duo">
          <div className="stack s"><input className="in" name="step_title" data-tr={`st${r.k}`} defaultValue={r.title} placeholder="Ví dụ: Chuốt dáng trên bàn xoay" aria-label={t(`Tên bước ${i + 1}, tiếng Việt`, `Step ${i + 1} name, Vietnamese`)} maxLength={80} /><textarea className="in" name="step_detail" data-tr={`sd${r.k}`} defaultValue={r.detail} rows={2} placeholder="Làm thế nào, mất bao lâu" aria-label={t(`Mô tả bước ${i + 1}, tiếng Việt`, `Step ${i + 1} description, Vietnamese`)} maxLength={500} /></div>
          <div className="stack s"><input className="in" lang="en" name="stepEn_title" data-tren={`st${r.k}`} defaultValue={r.titleEn} placeholder="Example: Throwing on the wheel" aria-label={t(`Tên bước ${i + 1}, tiếng Anh`, `Step ${i + 1} name, English`)} maxLength={100} /><textarea className="in" lang="en" name="stepEn_detail" data-tren={`sd${r.k}`} defaultValue={r.detailEn} rows={2} placeholder="How it is done, how long it takes" aria-label={t(`Mô tả bước ${i + 1}, tiếng Anh`, `Step ${i + 1} description, English`)} maxLength={700} /></div></div></div></div>)}
      {rows.length < 10 && <button type="button" className="btn alt" style={{ justifySelf: 'start' }} onClick={() => setRows([...rows, { title: '', detail: '', k: next.current++ }])}><Icon n="plus" s={18} />{t('Thêm bước', 'Add a step')}</button>}
    </div>
  );
}
