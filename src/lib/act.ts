import 'server-only';
import { revalidatePath } from 'next/cache';
import { unstable_rethrow } from 'next/navigation';
import { getUser } from './auth';
import { L, pick } from './fmt';
import { getLang } from './lang';
import { Oops } from './util';

export type Result = { ok?: string; error?: string; data?: Record<string, string> };
/** Bọc hành động: lỗi hiểu được thì báo cho người dùng, lỗi khác ghi log. */
export function act(fn: (fd: FormData) => Promise<Result | void>, { guest = false } = {}) {
  return async (fd: FormData): Promise<Result> => {
    try {
      if (!guest && (await getUser())?.guest) throw new Oops(L('Bạn đang xem thử nên chưa lưu được gì. Mở xưởng của mình để làm thật nhé.', 'You are in preview mode, so nothing is saved. Open your own workshop to do this for real.'));
      const r = (await fn(fd)) ?? {};
      if (r.ok) r.ok = pick(r.ok, await getLang());
      if (!r.error) revalidatePath('/', 'layout');
      return r;
    } catch (e) {
      if (e instanceof Error && String((e as { digest?: string }).digest).startsWith('NEXT_REDIRECT')) revalidatePath('/', 'layout');
      unstable_rethrow(e);
      if (e instanceof Oops) return { error: pick(e.message, await getLang()) };
      console.error(e);
      return { error: pick(L('Máy chủ gặp lỗi nên chưa lưu được. Thử lại sau ít phút.', 'Something went wrong on our side and nothing was saved. Please try again in a few minutes.'), await getLang()) };
    }
  };
}
