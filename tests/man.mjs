// Chụp màn hình thật của web cho ba trang giới thiệu, chỉ chạy ở nhánh thử với dữ liệu mẫu.
import { chromium } from '@playwright/test';
import { mkdirSync } from 'node:fs';
const B = 'http://localhost:3001', E = process.env, bad = [], HOST = 'cham-beta-steel.vercel.app';
const OUT = E.OUT ?? 'ra'; mkdirSync(`${OUT}/man`, { recursive: true });
const b = await chromium.launch();
async function ctx(lang, tok, w = 390, h = 844, d = 2) {
  const c = await b.newContext({ viewport: { width: w, height: h }, deviceScaleFactor: d, hasTouch: w < 900, isMobile: w < 900, locale: lang === 'vi' ? 'vi-VN' : 'en-GB', timezoneId: 'Asia/Ho_Chi_Minh' });
  await c.addCookies([{ name: 'cham_l', value: lang, url: B }, ...(tok ? [{ name: 'cham_s', value: tok, url: B }] : [])]);
  const p = await c.newPage(); p.setDefaultTimeout(15000); p.on('pageerror', (e) => bad.push(p.url() + ' ' + e.message)); return p;
}
const go = async (p, u) => { const r = await p.goto(B + u, { waitUntil: 'networkidle' }); if (!r || r.status() !== 200) bad.push(`${r?.status()} ${u}`); };
async function snap(p, name, sel, off = 0) {
  await p.evaluate(async () => { for (let y = 0; y < document.body.scrollHeight; y += 600) { scrollTo(0, y); await new Promise((r) => setTimeout(r, 40)); } scrollTo(0, 0); });
  if (sel) await p.evaluate(([s, o]) => { const e = document.querySelector(s); if (e) scrollTo(0, e.getBoundingClientRect().top + scrollY - o); }, [sel, off]);
  await p.evaluate((h) => { const w = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT); while (w.nextNode()) { const n = w.currentNode; if (/https?:\/\/localhost:\d+/.test(n.nodeValue)) n.nodeValue = n.nodeValue.replace(/https?:\/\/localhost:\d+/g, 'https://' + h); } }, HOST);
  await p.waitForTimeout(350); await p.screenshot({ path: `${OUT}/man/${name}.jpg`, type: 'jpeg', quality: 93 });
}
const tryIt = async (n, f) => { try { await f(); } catch (e) { bad.push(n + ': ' + String(e.message).split('\n')[0]); } };
for (const [i, l] of ['vi', 'en'].entries()) {
  const s = `-${l}`, code = E.CODES.split(',')[i], claim = E.CLAIMS.split(',')[i], en = l === 'en';
  await tryIt('mua', async () => {
    const p = await ctx(l, E.TOK_A);
    await go(p, `/p/${code}`); await snap(p, 'm-ho-chieu' + s); await snap(p, 'm-cau-chuyen' + s, '#cau-chuyen', 118); await snap(p, 'm-nguon-goc' + s, '#nguon-goc', 118); await snap(p, 'm-cach-lam' + s, '#cach-lam', 118); await snap(p, 'm-nhan' + s, '#chu', 90);
    await p.getByLabel(en ? /Claim code/ : /Mã sở hữu/).fill(claim); await p.getByRole('button', { name: en ? 'Add to my collection' : 'Đưa vào tủ đồ của tôi' }).click();
    await p.getByText(en ? 'This piece is in your name' : 'Món này đứng tên bạn').first().waitFor(); await p.waitForTimeout(800); await p.goto(p.url().split('?')[0]); await p.waitForLoadState('networkidle'); await snap(p, 'm-dung-ten' + s, '#chu', 470);
    await p.getByRole('button', { name: en ? 'Proof of ownership, for a buyer to scan' : 'Mã xác nhận chủ, cho người mua quét' }).click(); await p.locator('dialog[open] svg').first().waitFor(); await p.waitForTimeout(500); await snap(p, 'm-ma-chu' + s); await p.keyboard.press('Escape'); await p.waitForTimeout(400);
    await p.getByRole('button', { name: en ? 'Transfer: give or resell' : 'Sang tên: tặng, bán lại' }).click(); await p.locator('dialog[open] [name=message]').fill(en ? 'Happy new home, Nam!' : 'Mừng Nam lên nhà mới nhé.'); await snap(p, 'm-sang-ten' + s);
    await p.getByRole('button', { name: en ? 'Create transfer link' : 'Tạo đường dẫn sang tên' }).click(); const link = (await p.locator('dialog .hash').textContent()).replace(/^https?:\/\/[^/]+/, '');
    const q = await ctx(l, E.TOK_B); await go(q, link); await snap(q, 'm-nhan-qua' + s); await q.getByRole('button', { name: en ? 'Add to my collection' : 'Nhận vào tủ đồ của tôi' }).click(); await q.waitForURL('**/p/**'); await q.waitForLoadState('networkidle'); await snap(q, 'm-hanh-trinh' + s, '#hanh-trinh', 118); await go(q, '/tu-do'); await snap(q, 'm-tu-do' + s);
  });
  await tryIt('nfc', async () => { const p = await ctx(l); await go(p, '/tem-mau'); await p.getByRole('button', { name: en ? 'Try a tap' : 'Chạm thử' }).click(); await p.waitForURL('**/p/**'); await p.waitForLoadState('networkidle'); const u = p.url().replace(B, ''); await snap(p, 'm-nfc-that' + s); const q = await ctx(l); await go(q, u); await snap(q, 'm-nfc-chep' + s); console.log(u.split('?')[0]); });
  await tryIt('canh bao', async () => { const p = await ctx(l); await go(p, `/p/${E.WATCH}`); await snap(p, 'm-nghi' + s); });
  await tryIt('khach', async () => { const p = await ctx(l); for (const [n, u] of [['m-trang-xuong', '/nha-ban/' + E.W2], ['m-san-pham', '/san-pham/tranh-dam-cuoi-chuot'], ['m-kham-pha', '/kham-pha'], ['m-lich', '/kham-pha/lich'], ['m-nhan-dien', '/nhan-dien']]) { await go(p, u); await snap(p, n + s); } await go(p, '/san-pham/' + E.PS); await snap(p, 'm-cong-doan' + s, '#cach-lam', 118); await go(p, '/tem-mau'); await snap(p, 'm-tem-mau' + s); });
  await tryIt('xuong', async () => {
    const X = `/xuong/${E.W1}`, list = [['tong-quan', X], ['san-pham', X + '/san-pham'], ['moi', X + '/san-pham/moi'], ['them', X + '/them'], ['lo', `${X}/ho-chieu/lo/${E.LO}`], ['sua', `${X}/san-pham/${E.PID}`], ['cap', X + '/ho-chieu/cap'], ['ghi-chip', X + '/ghi-chip'], ['kho', X + '/kho'], ['quet', X + '/kho/quet?viec=nhap'], ['kiem', X + '/kho/kiem'], ['khach-hoi', X + '/khach-hoi'], ['thong-ke', X + '/thong-ke'], ['ho-chieu', `${X}/ho-chieu/${E.WATCH}`], ['ho-so', X + '/ho-so']];
    const p = await ctx(l, E.TOK_X); for (const [n, u] of list) { await go(p, u); if (n === 'cap') { await p.locator('main select').first().selectOption({ index: 2 }); await p.locator('main input[type=number], main input[name=quantity]').first().fill('20'); await p.keyboard.press('Tab'); await p.evaluate(() => document.activeElement?.blur()); } await snap(p, 'x-' + n + s); }
    const d = await ctx(l, E.TOK_X, 1440, 900, 1); for (const [n, u] of [...list, ['to-tem', `/in/${E.LO}`]]) { await go(d, u); await snap(d, 'd-' + n + s); }
    const c = await ctx(l, null, 1440, 900, 1); for (const [n, u] of [['ho-chieu', `/p/${E.WATCH2}`], ['trang-xuong', '/nha-ban/' + E.W2]]) { await go(c, u); await snap(c, 'd-k-' + n + s); }
  });
}
await b.close(); console.log(bad.length ? 'CẦN XEM\n' + [...new Set(bad)].join('\n') : 'chụp đủ');
