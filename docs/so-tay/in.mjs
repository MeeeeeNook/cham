// Xuất tài liệu giải thích ra PDF: CHROME=/duong/dan/chrome node docs/so-tay/in.mjs
import { chromium } from '@playwright/test';
const b = await chromium.launch({ executablePath: process.env.CHROME || undefined }), p = await b.newPage();
await p.goto(new URL('./index.html', import.meta.url).href, { waitUntil: 'networkidle' }); await p.evaluate(() => document.fonts.ready);
await p.pdf({ path: 'public/giai-thich-cham.pdf', preferCSSPageSize: true, printBackground: true, displayHeaderFooter: true, headerTemplate: '<span></span>', footerTemplate: '<div style="width:100%;font-size:8px;padding:0 20mm;text-align:right;color:#555"><span class="pageNumber"></span></div>', tagged: true, outline: true });
await b.close();
