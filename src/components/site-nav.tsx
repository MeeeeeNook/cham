'use client';
import Link from 'next/link';
import { usePathname, useRouter } from 'next/navigation';
import { useEffect, useRef, type ReactNode } from 'react';
import { useF } from './lang';
import type { Lang } from '@/lib/fmt';
/** Menu xổ xuống, tự đóng khi bấm ra ngoài hoặc sang trang khác. */
export function Pop({ label, children, className = 'pop', title }: { label: ReactNode; children: ReactNode; className?: string; title?: string }) {
  const ref = useRef<HTMLDetailsElement>(null), path = usePathname();
  useEffect(() => { ref.current?.removeAttribute('open'); }, [path]);
  useEffect(() => { const f = (e: Event) => { const menu = ref.current; if (!menu?.open) return; if (e instanceof KeyboardEvent) { if (e.key !== 'Escape' || !menu.contains(document.activeElement)) return; e.preventDefault(); menu.open = false; menu.querySelector('summary')?.focus(); } else if (!menu.contains(e.target as Node)) menu.open = false; }; document.addEventListener('pointerdown', f); document.addEventListener('keydown', f); return () => { document.removeEventListener('pointerdown', f); document.removeEventListener('keydown', f); }; }, []);
  return <details ref={ref} className={className}><summary aria-label={title}>{label}</summary><div onClick={() => ref.current?.removeAttribute('open')}>{children}</div></details>;
}
export function NavLinks({ items, also = {} }: { items: [string, string][]; also?: Record<string, string[]> }) {
  const p = usePathname(), on = (h: string) => p === h || p.startsWith(h + '/') || (also[h] ?? []).some((x) => p.startsWith(x));
  return <>{items.map(([h, t]) => <Link key={h} href={h} aria-current={on(h) ? 'page' : undefined}>{t}</Link>)}</>;
}
export function Flag({ l }: { l: Lang }) {
  return l === 'vi' ? <svg className="flag" viewBox="0 0 30 20" aria-hidden="true"><path fill="#DA251D" d="M0 0h30v20H0z" /><path fill="#FF0" d="M15 4l1.35 4.15h4.36l-3.53 2.56 1.35 4.15L15 12.29l-3.53 2.57 1.35-4.15-3.53-2.56h4.36z" /></svg>
    : <svg className="flag" viewBox="0 0 60 40" aria-hidden="true"><path fill="#012169" d="M0 0h60v40H0z" /><path stroke="#fff" strokeWidth="8" d="M0 0l60 40M60 0L0 40" /><path stroke="#C8102E" strokeWidth="4" d="M0 0l60 40M60 0L0 40" /><path stroke="#fff" strokeWidth="13" d="M30 0v40M0 20h60" /><path stroke="#C8102E" strokeWidth="8" d="M30 0v40M0 20h60" /></svg>;
}
const NAME = { vi: 'Tiếng Việt', en: 'English' } as const;
export function LangMenu({ now, up }: { now?: Lang; up?: boolean }) {
  const { lang } = useF(), cur = now ?? lang, router = useRouter(), path = usePathname();
  const set = (to: Lang) => { document.cookie = `cham_l=${to};path=/;max-age=31536000;samesite=lax`; const q = new URLSearchParams(location.search); q.delete('lang'); router.replace(path + (q.size ? `?${q}` : ''), { scroll: false }); router.refresh(); };
  return <Pop title={cur === 'vi' ? 'Ngôn ngữ: Tiếng Việt' : 'Language: English'} className={up ? 'pop up' : 'pop lang-pop'} label={<><Flag l={cur} /><span className="lang-short">{cur === 'vi' ? 'VI' : 'EN'}</span></>}>{(['vi', 'en'] as const).map((l) => <button key={l} type="button" lang={l} aria-label={NAME[l]} aria-current={l === cur ? 'true' : undefined} onClick={() => set(l)}><Flag l={l} />{NAME[l]}</button>)}</Pop>;
}
/** Thẻ trong một trang: đánh dấu mục đang đọc. */
export function SpyTabs({ items, label }: { items: [string, string][]; label: string }) {
  const ref = useRef<HTMLElement>(null);
  useEffect(() => {
    const as = [...(ref.current?.querySelectorAll('a') ?? [])], secs = as.map((a) => document.getElementById(a.hash.slice(1)));
    const f = () => { let k = 0; secs.forEach((s, i) => { if (s && s.getBoundingClientRect().top < 190) k = i; }); if (innerHeight + scrollY > document.body.scrollHeight - 40) k = as.length - 1; as.forEach((a, i) => { if (i === k) { if (!a.hasAttribute('aria-current')) { a.setAttribute('aria-current', 'true'); ref.current?.scrollTo({ left: a.offsetLeft - 40 }); } } else a.removeAttribute('aria-current'); }); };
    f(); addEventListener('scroll', f, { passive: true }); return () => removeEventListener('scroll', f);
  }, [items]);
  return <nav ref={ref} className="tabx" aria-label={label}>{items.map(([h, t]) => <a key={h} href={`#${h}`}>{t}</a>)}</nav>;
}
export function Sort({ name, value, options, label }: { name: string; value: string; options: [string, string][]; label: string }) {
  const router = useRouter(), path = usePathname();
  return <select className="in" aria-label={label} value={value} onChange={(e) => { const q = new URLSearchParams(location.search); if (e.target.value) q.set(name, e.target.value); else q.delete(name); q.delete('trang'); router.push(`${path}?${q}`); }}>{options.map(([k, v]) => <option key={k} value={k}>{v}</option>)}</select>;
}
/** Vào trang kèm #muc thì tự mở đúng mục hỏi đáp đó. */
export function OpenHash() {
  useEffect(() => { const f = () => { const d = document.getElementById(decodeURIComponent(location.hash.slice(1))); if (d instanceof HTMLDetailsElement) { d.open = true; d.scrollIntoView({ block: 'center' }); } }; f(); addEventListener('hashchange', f); return () => removeEventListener('hashchange', f); }, []);
  return null;
}
