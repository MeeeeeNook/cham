'use client';
import { usePathname, useRouter } from 'next/navigation';
import { createContext, useContext, useMemo, type ReactNode } from 'react';
import { makeF, type F, type Lang } from '@/lib/fmt';
const Ctx = createContext<F>(makeF('vi'));
export function LangProvider({ lang, children }: { lang: Lang; children: ReactNode }) { const f = useMemo(() => makeF(lang), [lang]); return <Ctx.Provider value={f}>{children}</Ctx.Provider>; }
export const useF = () => useContext(Ctx);
/** Nút đổi ngôn ngữ, nhớ lựa chọn một năm. */
export function LangSwitch({ className = 'btn alt sm', now }: { className?: string; now?: Lang }) {
  const { lang } = useF(), cur = now ?? lang, router = useRouter(), path = usePathname(), to = cur === 'vi' ? 'en' : 'vi';
  return <button type="button" lang={to} className={className} onClick={() => {
    document.cookie = `cham_l=${to};path=/;max-age=31536000;samesite=lax`;
    const q = new URLSearchParams(location.search); q.delete('lang'); router.replace(path + (q.size ? `?${q}` : ''), { scroll: false }); router.refresh();
  }}>{to === 'en' ? 'English' : 'Tiếng Việt'}</button>;
}
