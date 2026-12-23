'use client';
import { useRef, useState, type ReactNode } from 'react';
/** Chia một biểu mẫu dài thành nhiều bước. Mọi ô vẫn nằm trong cùng một form nên gửi một lần. */
export function Wizard({ steps, submit }: { steps: { title: string; text?: string; need?: Record<string, string>; node: ReactNode }[]; submit: ReactNode }) {
  const [i, setI] = useState(0), [err, setErr] = useState(''), box = useRef<HTMLDivElement>(null);
  function next() {
    const form = box.current!.closest('form')!;
    const miss = Object.entries(steps[i].need ?? {}).find(([k]) => !String(new FormData(form).get(k) ?? '').trim());
    if (miss) { setErr(`Bạn chưa nhập ${miss[1]}.`); (form.elements.namedItem(miss[0]) as HTMLElement | null)?.focus(); return; }
    setErr(''); setI(i + 1); scrollTo({ top: 0 });
  }
  return <div ref={box} className="stack" onKeyDown={(e) => { if (e.key === 'Enter' && (e.target as HTMLElement).tagName === 'INPUT' && i < steps.length - 1) { e.preventDefault(); next(); } }}>
    <div className="wz" role="group" aria-label={`Bước ${i + 1} trên ${steps.length}`}>{steps.map((s, n) => <i key={s.title} data-on={n <= i || undefined} />)}</div>
    {steps.map((s, n) => <section key={s.title} hidden={n !== i} className="wz-step"><div className="stack"><div className="stack s"><p className="small muted">Bước {n + 1} trên {steps.length}</p><h2>{s.title}</h2>{s.text && <p className="muted">{s.text}</p>}</div>{s.node}</div></section>)}
    {err && <p className="msg err" role="alert">{err}</p>}
    <div className="btns">{i > 0 && <button type="button" className="btn alt" onClick={() => { setErr(''); setI(i - 1); scrollTo({ top: 0 }); }}>Quay lại</button>}{i < steps.length - 1 ? <button type="button" className="btn" onClick={next}>Tiếp tục</button> : submit}</div>
  </div>;
}
