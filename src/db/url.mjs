/**
 * Chọn cơ sở dữ liệu. Kho riêng của CHẠM có tên biến bắt đầu bằng CHAM (Vercel ghép từ ô Connection Name),
 * được ưu tiên hơn DATABASE_URL. direct = true thì lấy đường nối thẳng, dùng khi cập nhật bảng.
 */
const isPg = (v) => /^postgres(ql)?:\/\//.test(v ?? '');
export function ownUrl(env = process.env, direct = false) {
  const keys = Object.keys(env).filter((k) => /^CHAM/.test(k) && /_URL(_|$)/.test(k) && isPg(env[k]) && !/PRISMA|NO_SSL/.test(k)).sort();
  const flat = (k) => /UNPOOLED|NON_POOLING/.test(k);
  const score = (k) => (flat(k) === direct ? 0 : 2) + (/DATABASE_URL/.test(k) ? 0 : 1);
  keys.sort((a, b) => score(a) - score(b) || a.length - b.length || a.localeCompare(b));
  return keys.length ? env[keys[0]] : undefined;
}
export const sharedUrl = (env = process.env, direct = false) => (direct && env.DATABASE_URL_UNPOOLED) || env.DATABASE_URL || undefined;
