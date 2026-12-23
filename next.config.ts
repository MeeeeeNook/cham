import type { NextConfig } from 'next';

const config: NextConfig = {
  poweredByHeader: false,
  outputFileTracingIncludes: { '/quan-tri/cai-dat': ['./public/mau/*.jpg'] },
  experimental: { serverActions: { bodySizeLimit: '1mb' } },
  async redirects() {
    return [{ source: '/gioi-thieu.html', destination: '/hoi-dong', permanent: false }, { source: '/bat-dau', destination: '/', permanent: false }, { source: '/quan-tri/so-tay', destination: '/giai-thich-cham.pdf', permanent: false }];
  },
  async headers() {
    return [
      {
        source: '/(.*)',
        headers: [
          { key: 'X-Content-Type-Options', value: 'nosniff' },
          { key: 'Referrer-Policy', value: 'strict-origin-when-cross-origin' },
          { key: 'X-Frame-Options', value: 'SAMEORIGIN' },
          { key: 'Permissions-Policy', value: 'camera=(self), geolocation=(), microphone=(self)' },
        ],
      },
      { source: '/tra-loi-khach', headers: [{ key: 'Referrer-Policy', value: 'no-referrer' }, { key: 'X-Robots-Tag', value: 'noindex, nofollow' }, { key: 'Cache-Control', value: 'private, no-store' }] },
      { source: '/giai-thich-cham.pdf', headers: [{ key: 'X-Robots-Tag', value: 'noindex' }, { key: 'Cache-Control', value: 'no-cache' }] },
      { source: '/:f(cham-video.mp4|cham-poster.jpg)', headers: [{ key: 'Cache-Control', value: 'public, max-age=31536000, immutable' }] },
    ];
  },
};
export default config;
