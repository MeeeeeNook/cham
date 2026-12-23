import type { NextConfig } from 'next';

const config: NextConfig = {
  poweredByHeader: false,
  outputFileTracingIncludes: { '/quan-tri/so-tay': ['./docs/so-tay-van-hanh.pdf'], '/quan-tri/cai-dat': ['./public/mau/*.jpg'] },
  experimental: { serverActions: { bodySizeLimit: '1mb' } },
  async rewrites() {
    return { beforeFiles: [{ source: '/hoi-dong', destination: '/gioi-thieu.html' }], afterFiles: [], fallback: [] };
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
      { source: '/:f(cham-video.mp4|cham-poster.jpg)', headers: [{ key: 'Cache-Control', value: 'public, max-age=31536000, immutable' }] },
    ];
  },
};
export default config;
