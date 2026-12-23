import 'server-only';
import type { Metadata } from 'next';
import { cookies, headers } from 'next/headers';
import { cache } from 'react';
import { EN } from './en';
import { makeF, type Lang } from './fmt';

/** Ưu tiên lựa chọn của người dùng. Chưa chọn thì theo ngôn ngữ của máy: có tiếng Việt hoặc vùng Việt Nam thì tiếng Việt, còn lại tiếng Anh. */
export const getLang = cache(async (): Promise<Lang> => {
  const c = (await cookies()).get('cham_l')?.value;
  if (c === 'en' || c === 'vi') return c;
  const a = (await headers()).get('accept-language')?.trim();
  return !a || a === '*' || /\bvi\b|-VN\b/i.test(a) ? 'vi' : 'en';
});
export const getF = cache(async () => makeF(await getLang()));
export const meta = (vi: string, en: string, extra: Metadata = {}) => async (): Promise<Metadata> => ({ ...extra, title: (await getLang()) === 'en' ? en : vi });
/** Tiêu đề kèm một câu mô tả hai thứ tiếng cho máy tìm kiếm. */
export const metaD = (t: [string, string], d: [string, string], extra: Metadata = {}) => async (): Promise<Metadata> => { const i = (await getLang()) === 'en' ? 1 : 0; return { ...extra, title: t[i], description: d[i] }; };
export const metaT = (vi: string) => async (): Promise<Metadata> => ({ title: (await getLang()) === 'en' ? EN[vi] ?? vi : vi });
