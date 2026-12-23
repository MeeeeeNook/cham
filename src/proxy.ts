import { NextResponse, type NextRequest } from 'next/server';
// Chưa nối cơ sở dữ liệu thì đưa về một trang giải thích, không để lỗi trắng.
export function proxy(req: NextRequest) {
  if (process.env.DATABASE_URL) return NextResponse.next();
  return NextResponse.rewrite(new URL('/chua-san-sang', req.url));
}
export const config = { matcher: ['/((?!$|_next|chua-san-sang|gioi-thieu|cham-|icon|manifest|.*\\.(?:png|jpg|mp4|html|ico|svg)$).*)'] };
