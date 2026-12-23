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
export function Form({ action, children, className = 'stack', reset, onDone, hidden }: { action: Action; children: ReactNode; className?: string; reset?: boolean; onDone?: (r: Result) => void; hidden?: Record<string, string> }) {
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
    start(async () => {
      try {
        const r = (await action(fd)) ?? {};
        setRes(r);
        if (r.error) requestAnimationFrame(() => box.current?.scrollIntoView({ block: 'center', behavior: 'smooth' }));
        else { if (reset) form.reset(); onDone?.(r); }
      } catch (err) {
        if (err && typeof err === 'object' && 'digest' in err) throw err;
        setRes({ error: t('Mất kết nối nên chưa gửi được. Kiểm tra mạng rồi bấm lại.', 'You are offline, so nothing was sent. Check your connection and try again.') });
      }
    });
  }
  return (
    <Busy.Provider value={busy}>
      <form method="post" onSubmit={submit} className={className} noValidate>
        {hidden && Object.entries(hidden).map(([k, v]) => <input key={k} type="hidden" name={k} value={v} />)}
        {children}
        <div ref={box} aria-live="polite" style={{ display: res.error || res.ok ? 'block' : 'none' }}>{res.error ? <p className="msg err">{res.error}</p> : res.ok ? <p className="msg ok">{res.ok}</p> : null}</div>
      </form>
    </Busy.Provider>
  );
}
export function Submit({ children, className = 'btn full', busy: text, name, value }: { children: ReactNode; className?: string; busy?: string; name?: string; value?: string }) {
  const { t } = useF();
  const busy = useContext(Busy);
  return <button className={className} disabled={busy} name={name} value={value}>{busy ? text ?? t('Đang gửi…', 'Sending…') : children}</button>;
}
/** Nút bấm một lần, kết quả hiện ngay dưới nút. */
export function ActButton({ action, hidden, children, className = 'btn full', label }: { action: Action; hidden: Record<string, string>; children: ReactNode; className?: string; label?: string }) {
  const [busy, start] = useTransition();
  const [err, setErr] = useState('');
  return (
    <>
      <button type="button" className={className} disabled={busy} aria-label={label} onClick={() => { setErr(''); start(async () => { const fd = new FormData(); Object.entries(hidden).forEach(([k, v]) => fd.set(k, v)); const r = await action(fd); if (r?.error) setErr(r.error); }); }}>{children}</button>
      {err && <p className="msg err" role="alert">{err}</p>}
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
function Voice({ target }: { target: React.RefObject<(HTMLInputElement & HTMLTextAreaElement) | null> }) {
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
    await img.decode();
    const k = Math.min(1, max / Math.max(img.naturalWidth, img.naturalHeight));
    const c = document.createElement('canvas');
    c.width = Math.round(img.naturalWidth * k); c.height = Math.round(img.naturalHeight * k);
    const g = c.getContext('2d')!;
    g.fillStyle = '#fff'; g.fillRect(0, 0, c.width, c.height); g.drawImage(img, 0, 0, c.width, c.height);
    return await new Promise((ok, no) => c.toBlob((b) => (b ? ok(b) : no(new Error('toBlob'))), 'image/jpeg', 0.82));
  } finally { URL.revokeObjectURL(url); }
}
export function Images({ name, initial = [], max = 6, label, hint }: { name: string; initial?: string[]; max?: number; label: string; hint?: string }) {
  const { t } = useF();
  const [ids, setIds] = useState(initial);
  const [busy, setBusy] = useState(0);
  const [err, setErr] = useState('');
  async function add(files: FileList | null) {
    if (!files) return;
    setErr('');
    const pick = [...files].slice(0, max - ids.length);
    setBusy(pick.length);
    for (const f of pick) {
      try {
        const r = await fetch('/api/anh', { method: 'POST', body: await shrink(f), headers: { 'Content-Type': 'image/jpeg' } });
        const j = await r.json();
        if (!r.ok) throw new Error(j.error);
        setIds((v) => [...v, j.id]);
      } catch (e) { setErr(e instanceof Error && e.name === 'Error' && e.message.length > 12 ? e.message : t('Không tải được ảnh này. Thử ảnh khác hoặc kiểm tra mạng.', 'This photo did not upload. Try another, or check your connection.')); }
      setBusy((n) => n - 1);
    }
  }
  return (
    <div className="field"><span>{label}</span>
      <div className="pics">
        {ids.map((id) => <div key={id}><img src={`/anh/${id}`} alt="" /><input type="hidden" name={name} value={id} /><button type="button" className="x" aria-label={t('Bỏ ảnh này', 'Remove this photo')} onClick={() => setIds(ids.filter((x) => x !== id))}>×</button></div>)}
        {ids.length < max && <label className={`add ${busy ? 'busy' : ''}`}><Icon n="camera" />{busy ? t('Đang tải…', 'Uploading…') : t('Thêm ảnh', 'Add photo')}<input type="file" accept="image/*" multiple={max > 1} className="sr" disabled={busy > 0} onChange={(e) => { add(e.target.files); e.target.value = ''; }} /></label>}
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
export function Qty({ name = 'qty', max, value = 1 }: { name?: string; max: number; value?: number }) {
  const { t } = useF();
  const [n, setN] = useState(value);
  const set = (v: number) => setN(Math.min(max, Math.max(1, v || 1)));
  return <span className="stepper"><button type="button" aria-label={t('Bớt', 'Less')} onClick={() => set(n - 1)}>−</button><input name={name} inputMode="numeric" aria-label={t('Số lượng', 'Quantity')} value={n} onChange={(e) => set(parseInt(e.target.value.replace(/\D/g, ''), 10))} /><button type="button" aria-label={t('Thêm', 'More')} onClick={() => set(n + 1)}>+</button></span>;
}
export function Tabs({ items, label }: { items: { href: string; icon: string; text: string; main?: boolean; badge?: number; exact?: boolean }[]; label: string }) {
  const path = usePathname();
  return (
    <nav className="tabs" aria-label={label}>
      {items.map((t) => { const on = t.exact ? path === t.href : path === t.href || path.startsWith(t.href + '/'); return (
        <Link key={t.href} href={t.href} className={t.main ? 'main' : undefined} aria-current={on ? 'page' : undefined}><i style={{ fontStyle: 'normal' }}><Icon n={t.icon} s={t.main ? 27 : 23} /></i>{t.text}{!!t.badge && <span className="dot">{t.badge > 99 ? '99+' : t.badge}</span>}</Link>); })}
    </nav>
  );
}
/** Ghi nhận một lượt quét sau khi trang hiện ra. */
export function ScanPing({ code, k }: { code: string; k?: string }) {
  useEffect(() => { fetch('/api/quet', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ code, k }), keepalive: true }).catch(() => {}); }, [code, k]);
  return null;
}
export function Print() { return <button className="btn" type="button" onClick={() => window.print()}>In tem</button>; }
export function StepsEditor({ initial }: { initial: { title: string; detail: string }[] }) {
  const [rows, setRows] = useState(() => (initial.length ? initial : [{ title: '', detail: '' }]).map((r, i) => ({ ...r, k: i })));
  const next = useRef(rows.length);
  return (
    <fieldset className="stack" style={{ border: 0, padding: 0, margin: 0 }}><legend className="legend" style={{ padding: 0, marginBottom: 6 }}>Các công đoạn <span className="muted" style={{ fontWeight: 400 }}>(không bắt buộc)</span></legend>
      {rows.map((r, i) => <div key={r.k} className="card stack s"><div className="between"><b>Bước {i + 1}</b>{rows.length > 1 && <button type="button" className="link" style={{ background: 'none', border: 0, minHeight: 44 }} onClick={() => setRows(rows.filter((x) => x.k !== r.k))}>Bỏ bước này</button>}</div>
        <input className="in" name="step_title" defaultValue={r.title} placeholder="Ví dụ: Chuốt gốm trên bàn xoay" aria-label={`Tên bước ${i + 1}`} maxLength={80} /><textarea className="in" name="step_detail" defaultValue={r.detail} rows={2} placeholder="Làm thế nào, mất bao lâu" aria-label={`Mô tả bước ${i + 1}`} maxLength={500} style={{ minHeight: 76 }} /></div>)}
      {rows.length < 10 && <button type="button" className="btn alt" onClick={() => setRows([...rows, { title: '', detail: '', k: next.current++ }])}><Icon n="plus" s={20} />Thêm bước</button>}
    </fieldset>
  );
}
