// Chụp cả trang của ba trang giới thiệu, điện thoại và máy tính.
import { chromium } from '@playwright/test';
import { mkdirSync } from 'node:fs';
const B = 'http://localhost:3001', O = process.env.OUT + '/trang', bad = []; mkdirSync(O, { recursive: true });
const b = await chromium.launch();
for (const l of ['vi', 'en']) for (const [w, h] of [[390, 844], [1440, 900], ...(l === 'vi' ? [[360, 740], [820, 1180]] : [])]) {
  const c = await b.newContext({ viewport: { width: w, height: h }, isMobile: w < 900, hasTouch: w < 900 }); await c.addCookies([{ name: 'cham_l', value: l, url: B }]); const p = await c.newPage(); p.on('pageerror', (e) => bad.push(p.url() + ' ' + e.message)); p.on('console', (m) => { if (m.type() === 'error') bad.push(p.url() + ' ' + m.text().slice(0, 200)); }); p.on('response', (r) => { if (r.status() >= 400) bad.push(r.status() + ' ' + r.url()); });
  for (const u of ['/hoi-dong', '/ve-cham', '/xuong', '/']) {
    await p.goto(B + u, { waitUntil: 'networkidle' }); await p.evaluate(async () => { for (let y = 0; y < document.body.scrollHeight; y += 500) { scrollTo(0, y); await new Promise((r) => setTimeout(r, 70)); } scrollTo(0, 0); }); await p.waitForTimeout(500);
    const [sw, small] = await p.evaluate(() => [document.documentElement.scrollWidth, [...document.querySelectorAll('main a, main button, main summary')].filter((e) => { const r = e.getBoundingClientRect(); return r.height && r.height < 40 && getComputedStyle(e).display !== 'inline' && !e.closest('p'); }).map((e) => `${e.textContent.trim().slice(0, 24)} ${Math.round(e.getBoundingClientRect().height)}`)]);
    if (sw > w + 1) bad.push(`${w} ${l} ${u} tràn ngang ${sw}`); if (small.length && w < 900) console.log(`${w} ${l} ${u} nhỏ: ${[...new Set(small)].slice(0, 12).join(' | ')}`);
    await p.screenshot({ path: `${O}/${w}-${l}${u.replace(/\//g, '_')}.jpg`, type: 'jpeg', quality: 72, fullPage: true, style: '.tabs{display:none!important}' });
  } await c.close();
}
await b.close(); console.log(bad.length ? 'CẦN XEM\n' + [...new Set(bad)].join('\n') : 'mọi trang mở được');
