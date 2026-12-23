'use client';
import Link from 'next/link';
import { usePathname, useRouter } from 'next/navigation';
import { createContext, useContext, useEffect, useId, useLayoutEffect, useRef, useState, useTransition, type FormEvent, type ReactNode } from 'react';
import { flushSync } from 'react-dom';
import { createUploadQueue, uploadsBlocked, type UploadTask } from '@/lib/upload-queue';
import { bindUploads, FormUploads, useUploadQueue, useUploadState } from './upload-state';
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
  const [uploads] = useState(createUploadQueue), upload = useUploadState(uploads);
  const box = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (!res.error) return;
    box.current?.focus({ preventScroll: true });
    box.current?.scrollIntoView({ block: 'center', behavior: 'smooth' });
  }, [res]);
  function submit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    if (busy || uploadsBlocked(uploads.snapshot())) return;
    const form = e.currentTarget;
    const fd = new FormData(form, (e.nativeEvent as SubmitEvent).submitter);
    setRes({});
    const clean = () => { if (keep) try { localStorage.removeItem(DRAFT + keep); } catch { /* bỏ qua */ } };
    start(async () => {
      try {
        const r = (await action(fd)) ?? {};
        setRes(r);
        if (!r.error) { clean(); if (reset) form.reset(); onDone?.(r); }
      } catch (err) {
        if (err && typeof err === 'object' && 'digest' in err) { if (String(err.digest).startsWith('NEXT_REDIRECT')) clean(); throw err; }
        setRes({ error: t('Mất kết nối nên chưa gửi được. Kiểm tra mạng rồi bấm lại.', 'You are offline, so nothing was sent. Check your connection and try again.') });
      }
    });
  }
  return (
    <Busy.Provider value={busy}><FormUploads.Provider value={uploads}>
      <form ref={form => { if (form) bindUploads(form, uploads); }} method="post" onSubmit={submit} className={className} noValidate>
        {hidden && Object.entries(hidden).map(([k, v]) => <input key={k} type="hidden" name={k} value={v} />)}
        {keep && <Keep k={keep} />}{children}
        {upload.pending > 0 ? <p className="msg info" role="status">{t('Đang tải ảnh. Chờ ảnh tải xong rồi gửi biểu mẫu.', 'Uploading photos. Wait for them to finish before submitting.')}</p> : upload.failed > 0 ? <p className="msg warn" role="status">{t('Có ảnh chưa tải được. Thử lại hoặc chọn bỏ ảnh lỗi trước khi gửi.', 'Some photos did not upload. Retry or explicitly discard the failed photos before submitting.')}</p> : null}
        <div ref={box} aria-live="polite" aria-atomic="true" className={res.error || res.ok ? undefined : 'sr'} tabIndex={res.error ? -1 : undefined}>{res.error ? <p className="msg err">{res.error}</p> : res.ok ? <p className="msg ok">{res.ok}</p> : null}</div>
      </form>
    </FormUploads.Provider></Busy.Provider>
  );
}
export function Submit({ children, className = 'btn full', busy: text, name, value }: { children: ReactNode; className?: string; busy?: string; name?: string; value?: string }) {
  const { t } = useF();
  const busy = useContext(Busy), upload = useUploadState();
  return <button className={className} disabled={busy || uploadsBlocked(upload)} name={name} value={value}>{busy ? text ?? t('Đang gửi…', 'Sending…') : upload.pending ? t('Đang tải ảnh…', 'Uploading photos…') : upload.failed ? t('Xử lý ảnh lỗi trước', 'Resolve failed photos first') : children}</button>;
}
/** Nút làm một việc. `sure` là câu hỏi lại trước khi làm, `why` thì có thêm ô ghi lý do. */
export function ActButton({ action, hidden, children, className = 'btn full', label, sure, why }: { action: Action; hidden: Record<string, string>; children: ReactNode; className?: string; label?: string; sure?: string; why?: string }) {
  const { t } = useF();
  const [busy, start] = useTransition();
  const [err, setErr] = useState(''), [ok, setOk] = useState('');
  const titleId = useId(), ask = useRef<HTMLDialogElement>(null), note = useRef<HTMLTextAreaElement>(null), cancel = useRef<HTMLButtonElement>(null);
  const openAsk = () => { ask.current?.showModal(); (why ? note.current : cancel.current)?.focus(); };
  const go = () => { setErr(''); setOk(''); start(async () => { const fd = new FormData(); Object.entries(hidden).forEach(([k, v]) => fd.set(k, v)); if (note.current?.value) fd.set('note', note.current.value); const r = await action(fd); if (r?.error) setErr(r.error); else { ask.current?.close(); if (r?.ok) { setOk(r.ok); setTimeout(() => setOk(''), 4000); } } }); };
  return (
    <>
      <button type="button" className={className} disabled={busy} aria-label={label} aria-haspopup={sure || why ? "dialog" : undefined} onClick={() => (sure || why ? openAsk() : go())}>{children}</button>
      {(sure || why) && <dialog ref={ask} className="sheet" aria-labelledby={titleId} onClick={(e) => { if (e.target === ask.current) ask.current?.close(); }}><div className="stack"><h2 id={titleId}>{label || children}</h2>{sure && <p>{sure}</p>}{why && <label className="field"><span>{why}</span><textarea ref={note} className="in" rows={3} maxLength={500} /></label>}{err && <p className="msg err" role="alert">{err}</p>}<div className="acts"><button type="button" className={className.includes('bad') ? 'btn bad' : 'btn'} disabled={busy} onClick={go}>{children}</button><button ref={cancel} type="button" className="btn alt" onClick={() => ask.current?.close()}>{t('Thôi', 'Cancel')}</button></div></div></dialog>}
      {err && !sure && !why && <p className="msg err" role="alert">{err}</p>}{ok && <p className="toast" role="status">{ok}</p>}
    </>
  );
}
export function Sheet({ trigger, title, children, className = 'btn alt full', label }: { trigger: ReactNode; title: string; children: ReactNode; className?: string; label?: string }) {
  const { t } = useF();
  const ref = useRef<HTMLDialogElement>(null), heading = useRef<HTMLHeadingElement>(null), titleId = useId();
  const [open, setOpen] = useState(false);
  const path = usePathname();
  useEffect(() => { ref.current?.close(); }, [path]);
  useLayoutEffect(() => {
    const dialog = ref.current;
    if (open && dialog && !dialog.open) {
      dialog.showModal();
      heading.current?.focus({ preventScroll: true });
    }
  }, [open]);
  return (
    <>
      <button type="button" className={className} aria-label={label} aria-haspopup="dialog" onClick={() => setOpen(true)}>{trigger}</button>
      <dialog ref={ref} className="sheet" aria-labelledby={titleId} onClose={() => setOpen(false)} onClick={(e) => { if (e.target === ref.current) ref.current?.close(); }}>
        {open && <div><div className="between"><h2 id={titleId} ref={heading} tabIndex={-1}>{title}</h2><button type="button" className="ic" aria-label={t('Đóng', 'Close')} onClick={() => ref.current?.close()}><Icon n="cross" /></button></div>{children}</div>}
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
      <div className="inwrap"><input id={id} name={name} className="in" type={show ? 'text' : 'password'} autoComplete={autoComplete} autoCapitalize="none" aria-describedby={hint ? id + "h" : undefined} style={{ paddingRight: 64 }} />
        <button type="button" className="ic small b" style={{ width: 56 }} onClick={() => setShow(!show)} aria-pressed={show}>{show ? t('Ẩn', 'Hide') : t('Hiện', 'Show')}</button></div>
      {hint && <small id={id + "h"}>{hint}</small>}</div>
  );
}
export function Select({ label, name, options, hint, empty, ...p }: { label: string; name: string; options: Record<string, string> | string[]; hint?: string; empty?: string } & Omit<React.SelectHTMLAttributes<HTMLSelectElement>, 'name'>) {
  const id = useId();
  const list = Array.isArray(options) ? options.map((o) => [o, o]) : Object.entries(options);
  return (
    <div className="field"><label htmlFor={id} className="legend">{label}</label>
      <select id={id} name={name} className="in" aria-describedby={hint ? id + "h" : undefined} {...p}>{empty != null && <option value="">{empty}</option>}{list.map(([k, v]) => <option key={k} value={k}>{v}</option>)}</select>
      {hint && <small id={id + "h"}>{hint}</small>}</div>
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
export function Images({ name, initial = [], max = 6, label, hint, keep, wide, purpose }: { name: string; initial?: string[]; max?: number; label: string; hint?: string; keep?: boolean; wide?: boolean; purpose?: 'claim-evidence' | 'report-evidence' }) {
  const { t } = useF();
  const hintId = useId();
  const parentQueue = useUploadQueue(), [localQueue] = useState(createUploadQueue), queue = parentQueue ?? localQueue;
  const [ids, setIds] = useState(initial), [busy, setBusy] = useState(0);
  const [failed, setFailed] = useState<{ file: File; task: UploadTask; error: string }[]>([]);
  const running = useRef(false), mounted = useRef(true), tasks = useRef(new Set<UploadTask>());
  useEffect(() => { mounted.current = true; return () => { mounted.current = false; for (const task of tasks.current) task.discard(); tasks.current.clear(); }; }, []);
  async function send(file: File, task: UploadTask) {
    try {
      const r = await fetch('/api/anh', { method: 'POST', body: await shrink(file), headers: { 'Content-Type': 'image/jpeg', ...(purpose ? { 'X-CHAM-Image-Purpose': purpose } : {}) } });
      const j = await r.json(); if (!r.ok) throw new Error(j.error);
      if (typeof j.id !== 'string' || !j.id) throw new Error('upload');
      // A submit reads DOM FormData, not React state. Commit the hidden ID
      // before releasing the synchronous form guard.
      if (mounted.current) flushSync(() => {
        setIds(v => [...v, j.id]); setFailed(v => v.filter(x => x.task !== task));
      });
      task.succeed(); tasks.current.delete(task);
    } catch (e) {
      if (mounted.current) flushSync(() => setFailed(v => [...v.filter(x => x.task !== task), { file, task, error: photoError(e, t) }]));
      task.fail();
    } finally { if (mounted.current) setBusy(n => Math.max(0, n - 1)); }
  }
  async function add(files: FileList | null) {
    if (!files || running.current || failed.length) return;
    const pick = [...files].slice(0, Math.max(0, max - ids.length)); if (!pick.length) return;
    running.current = true;
    const batch = pick.map(file => { const task = queue.begin(); tasks.current.add(task); return { file, task }; });
    setBusy(batch.length);
    try { for (const x of batch) { if (!mounted.current) break; await send(x.file, x.task); } }
    finally { running.current = false; }
  }
  async function retry(x: typeof failed[number]) {
    if (running.current || !x.task.retry()) return;
    running.current = true; setBusy(1);
    try { await send(x.file, x.task); } finally { running.current = false; }
  }
  function discard(task: UploadTask) {
    if (running.current) return;
    flushSync(() => setFailed(v => v.filter(x => x.task !== task)));
    task.discard(); tasks.current.delete(task);
  }
  return (
    <div className={keep ? 'shot' : 'field'}>{keep ? !ids.length && <input type="hidden" name={name} value="" /> : <span>{label}</span>}
      <div className={wide ? 'pics wide' : 'pics'}>
        {ids.map((id) => <div key={id}><img src={`/anh/${id}`} alt="" /><input type="hidden" name={name} value={id} /><button type="button" className="x" aria-label={t('Bỏ ảnh này', 'Remove this photo')} onClick={() => setIds(v => v.filter(x => x !== id))}>×</button></div>)}
        {ids.length < max && <label className={`add ${busy ? 'busy' : ''}`}><Icon n="camera" />{busy ? t(`Đang tải ${busy} ảnh…`, `Uploading ${busy} photo(s)…`) : keep ? label : t('Thêm ảnh', 'Add photo')}<input type="file" accept="image/*" multiple={max > 1} className="sr" aria-label={t(`Thêm ảnh: ${label}`, `Add photo: ${label}`)} aria-describedby={hint ? hintId : undefined} disabled={busy > 0 || failed.length > 0} onChange={(e) => { void add(e.target.files); e.target.value = ''; }} /></label>}
      </div>
      {failed.map((x, n) => <div key={n} className="msg err stack" role="status"><p>{x.error}</p><div className="acts"><button type="button" className="btn sm alt" disabled={busy > 0} onClick={() => void retry(x)}>{t('Thử lại ảnh này', 'Retry this photo')}</button><button type="button" className="btn sm" disabled={busy > 0} onClick={() => discard(x.task)}>{t('Bỏ ảnh lỗi', 'Discard failed photo')}</button></div></div>)}
      {hint && <small id={hintId}>{hint}</small>}</div>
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
        <div className="stepx"><Images name="step_image" max={1} keep label={t(`Ảnh bước ${i + 1}`, `Step ${i + 1} photo`)} initial={r.image ? [r.image] : []} /><div className="duo">
          <div className="stack s"><input className="in" name="step_title" data-tr={`st${r.k}`} defaultValue={r.title} placeholder="Ví dụ: Chuốt dáng trên bàn xoay" aria-label={t(`Tên bước ${i + 1}, tiếng Việt`, `Step ${i + 1} name, Vietnamese`)} maxLength={80} /><textarea className="in" name="step_detail" data-tr={`sd${r.k}`} defaultValue={r.detail} rows={2} placeholder="Làm thế nào, mất bao lâu" aria-label={t(`Mô tả bước ${i + 1}, tiếng Việt`, `Step ${i + 1} description, Vietnamese`)} maxLength={500} /></div>
          <div className="stack s"><input className="in" lang="en" name="stepEn_title" data-tren={`st${r.k}`} defaultValue={r.titleEn} placeholder="Example: Throwing on the wheel" aria-label={t(`Tên bước ${i + 1}, tiếng Anh`, `Step ${i + 1} name, English`)} maxLength={100} /><textarea className="in" lang="en" name="stepEn_detail" data-tren={`sd${r.k}`} defaultValue={r.detailEn} rows={2} placeholder="How it is done, how long it takes" aria-label={t(`Mô tả bước ${i + 1}, tiếng Anh`, `Step ${i + 1} description, English`)} maxLength={700} /></div></div></div></div>)}
      {rows.length < 10 && <button type="button" className="btn alt" style={{ justifySelf: 'start' }} onClick={() => setRows([...rows, { title: '', detail: '', k: next.current++ }])}><Icon n="plus" s={18} />{t('Thêm bước', 'Add a step')}</button>}
    </div>
  );
}
