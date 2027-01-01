import type { NextConfig } from 'next';
import { MOVED } from './src/lib/moved';

const config: NextConfig = {
  poweredByHeader: false,
  outputFileTracingIncludes: { '/quan-tri/cai-dat': ['./public/mau/*.jpg'] },
  // Quay lại trang vừa xem trong 30 giây thì hiện ngay, không hỏi lại máy chủ. Lưu gì đó xong thì bộ nhớ này tự xóa.
  experimental: { serverActions: { bodySizeLimit: '1mb' }, staleTimes: { dynamic: 30 } },
  async redirects() {
    return [...Object.entries(MOVED).flatMap(([k, l]) => l.map(([a, b]) => ({ source: `/${k}/${a}`, destination: `/${k}/${b}`, permanent: true }))), { source: '/gioi-thieu.html', destination: '/hoi-dong', permanent: false }, { source: '/cham-ghi-chip.apk', destination: '/cham-app.apk', permanent: false }, { source: '/bat-dau', destination: '/', permanent: false }, { source: '/quan-tri/so-tay', destination: '/giai-thich-cham.pdf', permanent: false }];
  },
  async headers() {
    return [
      { source: '/cham-app.apk', headers: [{ key: 'Content-Type', value: 'application/vnd.android.package-archive' }, { key: 'Content-Disposition', value: 'attachment; filename="cham.apk"' }] },
      {
        source: '/(.*)',
        headers: [
          { key: 'X-Content-Type-Options', value: 'nosniff' },
          { key: 'X-Robots-Tag', value: 'noindex, nofollow' }, // chưa ra mắt. Ra mắt thì bỏ dòng này và dòng robots trong src/app/layout.tsx
          { key: 'Referrer-Policy', value: 'strict-origin-when-cross-origin' },
          { key: 'X-Frame-Options', value: 'SAMEORIGIN' },
          { key: 'Permissions-Policy', value: 'camera=(self), geolocation=(), microphone=(self)' },
        ],
      },
      { source: '/cham-app.json', headers: [{ key: 'Cache-Control', value: 'no-cache' }] },
      { source: '/giai-thich-cham.pdf', headers: [{ key: 'X-Robots-Tag', value: 'noindex' }, { key: 'Cache-Control', value: 'no-cache' }] },
      { source: '/:f(cham-video.mp4|cham-poster.jpg)', headers: [{ key: 'Cache-Control', value: 'public, max-age=31536000, immutable' }] },
    ];
  },
};
export default config;
