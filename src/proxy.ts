import { dbUrl } from '@/db';
import { NextResponse, type NextRequest } from 'next/server';

const ADMIN = process.env.ADMIN_HOST?.toLowerCase(), SITE = process.env.SITE_URL?.replace(/\/$/, '');
const inAdmin = /^\/(quan-tri|khoi-tao)(\/|$)/, onAdminHost = /^\/(quan-tri|khoi-tao|dang-nhap|quen-mat-khau|api|anh)(\/|$)/;
/**
 * Chưa nối cơ sở dữ liệu thì đưa về một trang giải thích.
 * Có ADMIN_HOST thì khu quản trị nằm ở địa chỉ riêng, đăng nhập riêng; trang cho người mua ở SITE_URL.
 */
export function proxy(req: NextRequest) {
  const { pathname: p, search } = req.nextUrl;
  if (!dbUrl()) return p === '/' ? NextResponse.next() : NextResponse.rewrite(new URL('/chua-san-sang', req.url));
  if (ADMIN && SITE && (req.method === 'GET' || req.method === 'HEAD')) {
    const host = (req.headers.get('x-forwarded-host') || req.headers.get('host') || '').toLowerCase();
    if (host === ADMIN) {
      if (p === '/') return NextResponse.redirect(new URL('/quan-tri', req.url));
      if (!onAdminHost.test(p)) return NextResponse.redirect(SITE + p + search);
    } else if (SITE === `https://${host}` && inAdmin.test(p)) return NextResponse.redirect(`https://${ADMIN}${p}${search}`);
  }
  return NextResponse.next();
}
export const config = { matcher: ['/((?!_next|chua-san-sang|gioi-thieu|cham-|mau/|icon|apple-icon|manifest|.*\\.(?:png|jpg|mp4|html|ico|svg)$).*)'] };
