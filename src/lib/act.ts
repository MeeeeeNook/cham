import 'server-only';
import { revalidatePath } from 'next/cache';
import { unstable_rethrow } from 'next/navigation';
import { Oops } from './util';

export type Result = { ok?: string; error?: string; data?: Record<string, string> };
/** Bọc hành động: lỗi hiểu được thì báo cho người dùng, lỗi khác ghi log. */
export function act(fn: (fd: FormData) => Promise<Result | void>) {
  return async (fd: FormData): Promise<Result> => {
    try {
      const r = (await fn(fd)) ?? {};
      if (!r.error) revalidatePath('/', 'layout');
      return r;
    } catch (e) {
      unstable_rethrow(e);
      if (e instanceof Oops) return { error: e.message };
      console.error(e);
      return { error: 'Máy chủ gặp lỗi nên chưa lưu được. Thử lại sau ít phút.' };
    }
  };
}
