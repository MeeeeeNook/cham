import '@fontsource/be-vietnam-pro/400.css';
import '@fontsource/be-vietnam-pro/500.css';
import '@fontsource/be-vietnam-pro/600.css';
import '@fontsource/be-vietnam-pro/700.css';
import '@fontsource-variable/phudu';
import './globals.css';
import type { Metadata, Viewport } from 'next';
import type { ReactNode } from 'react';
import { LangProvider } from '@/components/lang';
import { getLang } from '@/lib/lang';

export const dynamic = 'force-dynamic';
const site = process.env.SITE_URL || (process.env.VERCEL_PROJECT_PRODUCTION_URL ? `https://${process.env.VERCEL_PROJECT_PRODUCTION_URL}` : 'http://localhost:3000');
export const metadata: Metadata = {
  metadataBase: new URL(site),
  title: { default: 'CHẠM – Hộ chiếu số cho hàng thủ công Việt', template: '%s | CHẠM' },
  description: 'Quét tem để biết ai làm ra món đồ, làm bằng gì, ở làng nghề nào.',
  applicationName: 'CHẠM',
  appleWebApp: { capable: true, title: 'CHẠM', statusBarStyle: 'default' },
  formatDetection: { telephone: false },
};
export const viewport: Viewport = { width: 'device-width', initialScale: 1, viewportFit: 'cover', themeColor: '#f3f5fa' };
export default async function Root({ children }: { children: ReactNode }) {
  const lang = await getLang();
  return <html lang={lang}><body><LangProvider lang={lang}>{children}</LangProvider></body></html>;
}
