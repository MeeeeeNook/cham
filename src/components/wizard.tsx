'use client';
import { uploadsBlocked } from '@/lib/upload-queue';
import { useUploadQueue, useUploadState } from './upload-state';
import { useF } from '@/components/lang';
import { useId, useLayoutEffect, useRef, useState, type ReactNode } from 'react';
/** Chia một biểu mẫu dài thành nhiều bước. Mọi ô vẫn nằm trong cùng một form nên gửi một lần. */
export function Wizard({ steps, submit }: { steps: { title: string; text?: string; need?: Record<string, string>; check?: (fd: FormData) => [string, string] | null; node: ReactNode }[]; submit: ReactNode }) {
  const { T } = useF();
  const queue = useUploadQueue(), upload = useUploadState(), blocked = uploadsBlocked(upload);
  const [i, setI] = useState(0), [err, setErr] = useState(''), box = useRef<HTMLDivElement>(null);
  const stepId = useId(), changeFocus = useRef(false);
  useLayoutEffect(() => {
    if (!changeFocus.current) return;
    changeFocus.current = false;
    box.current?.querySelector<HTMLElement>('.wz-step:not([hidden]) h2')?.focus({ preventScroll: true });
    scrollTo({ top: 0 });
  }, [i]);
  function moveStep(to: number) { changeFocus.current = true; setErr(''); setI(to); }
  function next() {
    if (queue && uploadsBlocked(queue.snapshot())) return;
    const form = box.current!.closest('form')!;
    const miss = Object.entries(steps[i].need ?? {}).find(([k]) => !String(new FormData(form).get(k) ?? '').trim());
    if (miss) { setErr(T("Bạn chưa nhập {0}.", miss[1])); (form.elements.namedItem(miss[0]) as HTMLElement | null)?.focus(); return; }
    const bad = steps[i].check?.(new FormData(form));
    if (bad) { setErr(bad[1]); (form.elements.namedItem(bad[0]) as HTMLElement | null)?.focus(); return; }
    moveStep(i + 1);
  }
  return <div ref={box} className="stack" onKeyDown={(e) => { if (e.key === 'Enter' && (e.target as HTMLElement).tagName === 'INPUT' && i < steps.length - 1) { e.preventDefault(); next(); } }}>
    <div className="wz" role="group" aria-label={T("Bước {0} trên {1}", i + 1, steps.length)}>{steps.map((s, n) => <i key={s.title} data-on={n <= i || undefined} />)}</div>
    {steps.map((s, n) => <section key={s.title} hidden={n !== i} className="wz-step"><div className="stack"><div className="stack s"><p id={stepId + n} className="small muted">{T("Bước {0} trên {1}", n + 1, steps.length)}</p><h2 tabIndex={-1} aria-describedby={stepId + n}>{s.title}</h2>{s.text && <p className="muted">{s.text}</p>}</div>{s.node}</div></section>)}
    {err && <p className="msg err" role="alert">{err}</p>}
    <div className="btns">{i > 0 && <button type="button" className="btn alt" disabled={blocked} onClick={() => { if (queue && uploadsBlocked(queue.snapshot())) return; moveStep(i - 1); }}>{T("Quay lại")}</button>}{i < steps.length - 1 ? <button type="button" className="btn" disabled={blocked} onClick={next}>{T("Tiếp tục")}</button> : submit}</div>
  </div>;
}
