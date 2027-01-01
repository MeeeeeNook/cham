import '@fontsource/be-vietnam-pro/400.css';
import '@fontsource/be-vietnam-pro/500.css';
import '@fontsource/be-vietnam-pro/600.css';
import '@fontsource/be-vietnam-pro/700.css';
import '@fontsource-variable/phudu';
import './globals.css';
import type { Metadata, Viewport } from 'next';
import { headers } from 'next/headers';
import type { ReactNode } from 'react';
import { LangProvider } from '@/components/lang';
import { getLang } from '@/lib/lang';

export const dynamic = 'force-dynamic';
const site = process.env.SITE_URL || (process.env.VERCEL_PROJECT_PRODUCTION_URL ? `https://${process.env.VERCEL_PROJECT_PRODUCTION_URL}` : 'http://localhost:3000');
export async function generateMetadata(): Promise<Metadata> {
  const en = (await getLang()) === 'en';
  return {
    metadataBase: new URL(site),
    title: { default: en ? 'CHẠM – Digital passports for Vietnamese handicrafts' : 'CHẠM – Hộ chiếu số cho hàng thủ công Việt', template: '%s | CHẠM' },
    description: en ? 'Scan the tag to see who made a piece, what it is made of and which village it comes from.' : 'Quét tem để biết ai làm ra món đồ, làm bằng gì, ở làng nghề nào.',
    manifest: '/icon-cham.webmanifest', applicationName: 'CHẠM', appleWebApp: { capable: true, title: 'CHẠM', statusBarStyle: 'default' }, formatDetection: { telephone: false },
    robots: { index: false, follow: false }, // chưa ra mắt: tạm không cho máy tìm kiếm đưa vào kết quả
    openGraph: { siteName: 'CHẠM', images: ['/web/chia-se.jpg'] },
  };
}
export const viewport: Viewport = { width: 'device-width', initialScale: 1, viewportFit: 'cover', themeColor: '#f3f5fa' };
export default async function Root({ children }: { children: ReactNode }) {
  const lang = await getLang(), app = /ChamApp\//.test((await headers()).get('user-agent') ?? '');
  return <html lang={lang} data-app={app ? "" : undefined}><body>{/* eslint-disable-next-line @next/next/no-sync-scripts */}{app && <script src="/cham-app.js" />}<LangProvider lang={lang}>{children}</LangProvider></body></html>;
}
