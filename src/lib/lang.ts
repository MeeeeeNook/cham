import 'server-only';
import type { Metadata } from 'next';
import { cookies, headers } from 'next/headers';
import { cache } from 'react';
import { makeF, type Lang } from './fmt';

/** Ưu tiên lựa chọn của người dùng. Chưa chọn thì khách ở nước ngoài, máy không để tiếng Việt, sẽ thấy tiếng Anh. */
export const getLang = cache(async (): Promise<Lang> => {
  const c = (await cookies()).get('cham_l')?.value;
  if (c === 'en' || c === 'vi') return c;
  const h = await headers(), land = h.get('x-vercel-ip-country');
  return land && land !== 'VN' && !/\bvi\b/i.test(h.get('accept-language') ?? 'vi') ? 'en' : 'vi';
});
export const getF = cache(async () => makeF(await getLang()));
export const meta = (vi: string, en: string, extra: Metadata = {}) => async (): Promise<Metadata> => ({ ...extra, title: (await getLang()) === 'en' ? en : vi });
