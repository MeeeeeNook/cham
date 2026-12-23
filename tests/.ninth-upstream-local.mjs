// Chạy hết các luồng chính trên khung điện thoại.
// Cần một cơ sở dữ liệu trống, máy chủ đang chạy với ANTHROPIC_API_KEY=thu ANTHROPIC_BASE_URL=http://localhost:3228 SEPAY_API_KEY=thu,
// rồi: BASE=http://localhost:3100 SETUP_TOKEN=... ADMIN_CODES=MA1,MA2 node tests/e2e.mjs
import { chromium, devices } from '@playwright/test';
import assert from 'node:assert/strict';
import { mkdirSync } from 'node:fs';
import { createServer } from 'node:http';

const BASE = process.env.BASE ?? 'http://localhost:3100', SHOT = process.env.SHOTS;
if (SHOT) mkdirSync(SHOT, { recursive: true });
// AI giả: dịch bằng cách thêm chữ EN, nhận diện trả ba khả năng.
const fake = createServer((q, a) => { let b = ''; q.on('data', (d) => { b += d; }); q.on('end', () => {
  const j = JSON.parse(b), c = j.messages[0].content, k = Object.keys(j.output_config.format.schema.properties);
  const out = k.includes('guesses') ? { is_craft: true, ask: 'Ask which kiln made it.', guesses: [['Lọ gốm men lam', 'gom', 'cao'], ['Bình sơn mài', 'sonmai', 'thấp'], ['Lọ gỗ', 'go', 'thấp']].map(([name, craft, sure]) => ({ name, craft, sure, clues: 'Nét vẽ xanh dưới lớp men.' })) } : Object.fromEntries(k.map((x) => { let v = ''; try { v = JSON.parse(c.at(-1).text)[x]; } catch {} return [x, `EN ${v || x}`]; }));
  a.setHeader('Content-Type', 'application/json'); a.end(JSON.stringify({ content: [{ type: 'thinking', thinking: '' }, { type: 'text', text: JSON.stringify(out) }] })); }); }).listen(3228);
const browser = await chromium.launch({ executablePath: process.env.CHROME || undefined });
const problems = [];
async function person(name) {
  const ctx = await browser.newContext({ ...devices['iPhone 13'], defaultBrowserType: undefined, baseURL: BASE, locale: 'vi-VN' });
  await ctx.addCookies([{ name: 'cham_l', value: 'vi', url: BASE }]);
  const page = await ctx.newPage();
  page.setDefaultTimeout(15000);
  page.on('pageerror', (e) => problems.push(`${name} ${page.url()}: ${e.message}`));
  page.on('console', (m) => { if (m.type() === 'error' && !/404|Failed to load resource/.test(m.text())) problems.push(`${name} ${page.url()}: ${m.text().slice(0, 300)}`); });
  page.on('response', (r) => { if (r.status() >= 500) problems.push(`${name} ${r.status()} ${r.url()}`); });
  const go = async (u) => { const r = await page.goto(u, { waitUntil: 'networkidle' }); return r.status(); };
  const shot = async (n, full = false) => {
    const w = await page.evaluate(() => [document.documentElement.scrollWidth, innerWidth]);
    if (w[0] > w[1] + 1) problems.push(`${n}: tràn ngang ${w}`);
    if (SHOT) await page.screenshot({ path: `${SHOT}/${n}.png`, fullPage: full });
  };
  const press = (t, o = {}) => page.getByRole('button', { name: t, exact: true, ...o }).last().click();
  const see = (t) => page.getByText(t).first().waitFor();
  return { ctx, page, go, shot, press, see };
}
const step = (s) => console.log('✓', s);
const PW = 'gom-lua-tre-9';
const f = (p, n) => p.page.locator(`[name="${n}"]`).first();
const fill = async (p, o) => { for (const [k, v] of Object.entries(o)) await f(p, k).fill(v); };
const text = (p, sel = 'main') => p.page.locator(sel).first().innerText();
async function signup(p, name, phone, next = '/kham-pha') {
  await p.go(`/dang-ky?tiep=${next}`);
  await p.page.getByLabel('Họ tên').fill(name); await p.page.getByLabel('Số điện thoại hoặc email').fill(phone); await p.page.getByLabel('Mật khẩu', { exact: true }).fill(PW);
  await p.page.getByRole('checkbox').check(); await p.press('Tạo tài khoản');
  await p.page.waitForURL((u) => u.pathname === next); await p.page.waitForLoadState("networkidle");
}
// ảnh thử vẽ bằng canvas
const pic = async (p, hue) => Buffer.from((await p.page.evaluate((h) => { const c = document.createElement('canvas'); c.width = 1200; c.height = 1200; const g = c.getContext('2d'); g.fillStyle = `hsl(${h} 30% 88%)`; g.fillRect(0, 0, 1200, 1200); g.fillStyle = `hsl(${h} 45% 38%)`; g.beginPath(); g.ellipse(600, 680, 300, 360, 0, 0, 7); g.fill(); g.fillRect(500, 220, 200, 200); return c.toDataURL('image/jpeg', .8); }, hue)).split(',')[1], 'base64');

/* 0. Khách vãng lai: mọi trang công khai, hai thứ tiếng, máy tính và điện thoại */
const nu = await person('khach');
assert.equal(await nu.go('/'), 200); assert.match(await nu.page.title(), /CHẠM/);
for (const u of ['/san-pham', '/nha-ban', '/nghe-nhan', '/lang-nghe', '/lang-nghe/bat-trang', '/lang-nghe?vung=hoian', '/kham-pha', '/kham-pha/lich', '/kham-pha?q=xe+buyt', '/huong-dan/xuong', '/quet', '/tem-mau', '/nhan-dien', '/tim', '/hoi-dap', '/huong-dan', '/ve-cham', '/lien-he', '/dieu-khoan', '/xuong', '/hoi-dong', '/bao-cao']) { assert.equal(await nu.go(u), 200, u); await nu.shot('k' + u.replace(/\//g, '_')); }
assert.equal(await nu.go('/co-so/khong-co'), 404); assert.equal((await nu.ctx.request.get('/gioi-thieu.html', { maxRedirects: 0 })).status(), 307);
await nu.go('/san-pham'); await nu.page.locator('.tbar summary').first().click(); await nu.page.getByRole('button', { name: 'English' }).click(); await nu.page.getByRole('heading', { name: 'Products' }).waitFor(); assert.equal(await nu.page.locator('html').getAttribute('lang'), 'en');
await nu.page.locator('.tbar summary').first().click(); await nu.page.getByRole('button', { name: 'Tiếng Việt' }).click(); await nu.page.getByRole('heading', { name: 'Sản phẩm' }).waitFor(); step('trang công khai mở đủ, đổi ngôn ngữ có cờ');

/* 1. Quản trị */
const ad = await person('admin');
assert.equal(await ad.go('/quan-tri'), 200); assert.match(ad.page.url(), /dang-nhap/); step('chưa đăng nhập thì bị đưa sang đăng nhập');
const cd = async (p, code, name, who, pw) => { assert.equal(await p.go('/khoi-tao'), 200); await p.page.getByLabel('Mã khởi tạo').fill(code); await p.page.getByLabel('Họ tên').fill(name); await p.page.getByLabel('Số điện thoại hoặc email').fill(who); await p.page.getByLabel('Mật khẩu', { exact: true }).fill(pw); await p.press('Nhận quyền quản trị'); };
await cd(ad, 'sai', 'Quản Trị', 'admin@cham.test', PW); await ad.see('Mã khởi tạo chưa đúng');
await cd(ad, process.env.SETUP_TOKEN, 'Quản Trị', 'admin@cham.test', PW); await ad.page.waitForURL('**/quan-tri'); step('khởi tạo quản trị viên đầu tiên');
const [C1, C2] = process.env.ADMIN_CODES.split(','), a2 = await person('admin2');
await cd(a2, process.env.SETUP_TOKEN, 'Kẻ lạ', 'la@cham.test', PW); await a2.see('chưa đúng hoặc đã dùng');
await cd(a2, C1, 'Kẻ lạ', 'admin@cham.test', 'doan-bua-123'); await a2.see('Nhập đúng mật khẩu của tài khoản đó');
await cd(a2, C1.toLowerCase(), 'Cẩm Phúc', 'phuc@cham.test', PW); await a2.page.waitForURL('**/quan-tri');
const a3 = await person('admin3'); await cd(a3, C1, 'Hảo', 'hao@cham.test', PW); await a3.see('chưa đúng hoặc đã dùng');
await signup(a3, 'Hảo', 'hao@cham.test'); await cd(a3, C2, 'Hảo', 'hao@cham.test', PW); await a3.page.waitForURL('**/quan-tri');
assert.equal(await a3.go('/khoi-tao'), 404); step('mã quản trị: mỗi mã một lần, không chiếm được tài khoản người khác, hết mã thì đóng trang');
await ad.go('/quan-tri/cai-dat'); await ad.press('Tạo dữ liệu minh họa'); await ad.page.getByText('Ghi lại, mật khẩu chỉ hiện một lần').waitFor({ timeout: 60000 }); step('tạo dữ liệu minh họa');
await ad.page.getByLabel('Ngân hàng').selectOption('970422'); await ad.page.getByLabel('Số tài khoản').fill('0123456789'); await ad.page.getByLabel('Chủ tài khoản').fill('Nhom Cham'); await ad.press('Lưu'); await ad.see('Đã lưu.');

/* 2. Mở xưởng, chờ duyệt, được duyệt */
const ow = await person('owner');
await signup(ow, 'Nguyễn Thị Thảo', '0912 345 678', '/xuong/mo');
await fill(ow, { name: 'Gốm nhà Thảo' }); await f(ow, 'craft').selectOption('gom'); await ow.shot('xuong-mo'); await ow.press('Tiếp tục'); await f(ow, 'village').selectOption({ label: 'Bát Tràng, Hà Nội' }); await f(ow, 'province').selectOption('Hà Nội'); await fill(ow, { address: 'Xóm 2, Bát Tràng' }); await ow.press('Tiếp tục');
await fill(ow, { about: 'Xưởng nhỏ của gia đình.', founded: 'năm nảo năm nào' }); await ow.press('Gửi hồ sơ'); await ow.page.locator('.msg.err').first().waitFor(); await fill(ow, { founded: '500 TCN' });
await ow.press('Gửi hồ sơ'); await ow.page.waitForURL('**/xuong/gom-nha-thao'); await ow.page.getByText(/chờ duyệt|đang duyệt|xác minh/i).first().waitFor(); await ow.shot('xuong-cho', true);
assert.equal(await nu.go('/nha-ban/gom-nha-thao'), 404);
await ad.go('/quan-tri/co-so?loc=pending'); await ad.page.getByText('Gốm nhà Thảo').first().click(); await ad.page.waitForURL('**/co-so/*-*'); await ad.shot('ad-co-so', true); await ad.see('500 TCN'); await ad.press('Duyệt'); await ad.see('Đang hoạt động');
await nu.go('/nha-ban/gom-nha-thao'); await nu.see('500 TCN'); step('mở xưởng, nhận cả năm trước Công nguyên, quản trị duyệt');

/* 3. Trang của xưởng, sản phẩm hai thứ tiếng */
const B = '/xuong/gom-nha-thao';
await ow.go(`${B}/ho-so`); await fill(ow, { tagline: 'Gốm men lam vẽ tay' }); await fill(ow, { mile_year: 'Thời Lý', mile_vi: 'Cụ tổ dựng lò', mile_en: 'The first kiln' }); await ow.press('Lưu trang của xưởng'); await ow.page.locator('.msg').last().waitFor(); await ow.shot('ho-so', true);
await fill(ow, { taglineEn: 'Hand-painted blue and white', aboutEn: 'A small family workshop.' }); await ow.press('Lưu trang của xưởng'); await ow.see('chờ CHẠM đọc lại'); await nu.go('/nha-ban/gom-nha-thao'); assert.ok(!(await text(nu)).includes('Gốm men lam vẽ tay')); await ow.go(`${B}/ho-so`); assert.equal(await f(ow, 'tagline').inputValue(), 'Gốm men lam vẽ tay');
await ad.go('/quan-tri/co-so?loc=sua'); await ad.page.getByText('Gốm nhà Thảo').first().click(); await ad.page.waitForURL('**/co-so/*-*'); await ad.shot('ad-sua', true); await ad.press('Đồng ý, đưa lên trang'); await ad.page.getByText('Xưởng vừa sửa, đọc rồi mới lên trang').waitFor({ state: 'detached' }); await nu.go('/nha-ban/gom-nha-thao'); await nu.see('Gốm men lam vẽ tay'); await nu.see('Thời Lý'); step('chủ xưởng tự sửa trang của mình');
await ow.go(`${B}/nghe-nhan/moi`); await fill(ow, { name: 'Nguyễn Văn Đất' }); await ow.press('Lưu'); await ow.page.waitForURL('**/nghe-nhan'); await ow.see('Nguyễn Văn Đất');
await ow.go(`${B}/san-pham/moi`); await ow.page.locator('input[type=file]').first().setInputFiles([{ name: 'a.jpg', mimeType: 'image/jpeg', buffer: await pic(ow, 215) }, { name: 'b.jpg', mimeType: 'image/jpeg', buffer: await pic(ow, 25) }]);
await ow.page.locator('.pics img').nth(1).waitFor();
await fill(ow, { name: 'Lọ hoa men lam' }); await ow.press('Gửi duyệt'); await ow.page.locator('.msg.err').first().waitFor(); assert.equal(await f(ow, 'name').inputValue(), 'Lọ hoa men lam');
await fill(ow, { summary: 'Lọ cắm hoa vẽ sen.', story: 'Lọ chuốt tay.\nVẽ sen dưới men.', materials: 'Đất sét trắng, men tro', step_title: 'Chuốt dáng', step_detail: 'Lên dáng trên bàn xoay' }); await f(ow, 'artisan').selectOption({ label: 'Nguyễn Văn Đất' });
await ow.press('Gửi duyệt'); await ow.page.getByText(/tiếng Anh/i).first().waitFor(); assert.match(ow.page.url(), /moi$/); step('thiếu tiếng Anh thì chưa gửi duyệt được, chữ đã nhập còn nguyên');
await ow.press('Dịch giúp các ô tiếng Anh còn trống'); await ow.page.getByText(/Đã điền \d+ ô tiếng Anh/).waitFor(); assert.match(await f(ow, 'nameEn').inputValue(), /^EN /); await fill(ow, { nameEn: 'Blue-and-white flower vase', storyEn: 'Thrown by hand.\nLotus under the glaze.' });
await ow.press('Gửi duyệt'); await ow.page.waitForURL(/san-pham\/[0-9a-f-]{36}/); await ow.see('CHẠM đang duyệt'); await ow.shot('sp-xuong', true); const pid = ow.page.url().split('/').pop().split('?')[0];
assert.equal(await nu.go(`/san-pham/${pid}`), 404);
await ad.go('/quan-tri/san-pham'); await ad.page.getByText('Lọ hoa men lam').first().click(); await ad.page.waitForURL(`**/${pid}`); await ad.see('Blue-and-white flower vase'); await ad.shot('ad-duyet', true); assert.equal(await ad.page.locator('.twol input, .twol textarea').count(), 0);
await ad.press('Trả lại để sửa'); await ad.page.locator('dialog[open]').getByLabel(/Cần sửa gì/).fill('Ảnh hơi tối'); await ad.press('Trả lại'); await ad.page.locator('.bar .tag').filter({hasText:'Cần sửa'}).waitFor(); await ad.see('Ảnh hơi tối'); await ow.go(`${B}/san-pham/${pid}`); await ow.see('Ảnh hơi tối'); await ow.go(`${B}/san-pham/${pid}?sua=1`); await ow.press('Gửi duyệt'); await ow.see('CHẠM đang duyệt');
await ad.go(`/quan-tri/san-pham/${pid}`); await ad.press('Duyệt và đăng'); await ad.page.getByRole('link',{name:'Xem trang công khai'}).waitFor(); assert.equal(await nu.go(`/san-pham/${pid}`), 200); assert.match(nu.page.url(), /\/san-pham\/lo-hoa-men-lam$/); await nu.page.getByRole('link', { name: 'Nguyễn Văn Đất' }).first().click(); await nu.page.waitForURL('**/nghe-nhan/nguyen-van-dat-*'); await nu.see('Lọ hoa men lam'); assert.equal((await nu.ctx.request.get('/sitemap.xml')).status(), 200); assert.match(await (await nu.ctx.request.get('/sitemap.xml')).text(), /san-pham\/lo-hoa-men-lam/);
await nu.go('/san-pham/lo-hoa-men-lam'); await nu.ctx.addCookies([{ name: 'cham_l', value: 'en', url: BASE }]); await nu.go('/san-pham/lo-hoa-men-lam'); await nu.see('Blue-and-white flower vase'); await nu.see('Lotus under the glaze.'); await nu.shot('sp-en', true); await nu.ctx.addCookies([{ name: 'cham_l', value: 'vi', url: BASE }]); step('quản trị chỉ đọc, trả lại hoặc duyệt; trang sản phẩm có đường dẫn riêng, hai thứ tiếng');

/* 4. Hộ chiếu, in tem */
await ow.go(`${B}/ho-chieu/cap?sp=${pid}`); await ow.page.getByLabel('Số chiếc').fill('11'); await ow.press('Cấp hộ chiếu'); await ow.see('Gói Dùng thử còn 10'); await ow.page.getByLabel('Số chiếc').fill('6'); await ow.shot('cap'); await ow.press('Cấp hộ chiếu'); await ow.page.waitForURL('**/lo/**'); await ow.see('Đã cấp 6 hộ chiếu'); await ow.shot('lo');
const lo = ow.page.url().match(/lo\/([0-9a-f-]+)/)[1];
const csv = await (await ow.ctx.request.get(`${B}/ho-chieu/lo/${lo}/tep`)).text(); const rows = csv.trim().split('\r\n').slice(1).map((l) => l.split('","').map((c) => c.replace(/"/g, ''))); assert.equal(rows.length, 6); const [P1, P2, P3, P4, P5, P6] = rows.map((r) => ({ code: r[2], claim: r[3] })); assert.equal(P1.code.replace('-', '').length, 10); assert.equal(P1.claim.length, 6);
await ow.go(`/in/${lo}`); assert.equal(await ow.page.locator('.label').count(), 6); await ow.shot('in-tem'); step('cấp hộ chiếu, chặn vượt gói, in tem, tải CSV');

/* 5. Gói và NFC */
await ow.go(`${B}/goi`); await ow.shot('goi', true); await ow.press('Đăng ký Pro'); await ow.see('Chờ thanh toán gói Pro'); await ow.shot('goi-cho', true);
const ref = (await text(ow)).match(/CHAM[A-Z0-9]{6}/)[0], hook = (id, amount, key = 'thu') => ow.ctx.request.post('/api/sepay', { headers: { Authorization: `Apikey ${key}` }, data: { id, gateway: 'MBBank', transactionDate: '2026-12-23 10:00:00', accountNumber: '0123456789', code: null, content: `${ref} chuyen tien`, transferType: 'in', transferAmount: amount, accumulated: 0, subAccount: null, referenceCode: 'FT', description: '' } });
assert.equal((await hook(1, 4900000, 'sai')).status(), 401); assert.ok((await hook(2, 1000)).ok()); await ow.go(`${B}/goi`); assert.ok((await text(ow)).includes(ref)); assert.ok((await hook(3, 4900000)).ok()); assert.ok((await hook(3, 4900000)).ok()); await ow.go(`${B}/goi`); assert.ok(!(await text(ow)).includes(ref)); await ad.go('/quan-tri/goi'); await ad.shot('ad-goi'); step('chuyển khoản sai khóa, thiếu tiền bị chặn; đủ tiền thì tự bật gói');
await ad.go('/quan-tri/nfc'); await ad.press('Tạo tem ảo, không cần chip'); await ad.page.locator('dialog[open]').getByLabel('Xưởng').selectOption({ label: 'Gốm nhà Thảo' }); await ad.press('Tạo tem ảo'); const made = await ad.page.getByText(/Đã tạo tem ảo/).first().textContent(); const uid = made.match(/FF[0-9A-F]{12}/)[0];
await ow.go(`${B}/ho-chieu/${P1.code}`); await ow.shot('hc-xuong', true); await ow.press('Gắn tem NFC chống giả'); await ow.page.getByLabel('Số chip').fill(uid); await ow.press('Gắn vào hộ chiếu này'); await ow.see(uid);
await ad.go('/quan-tri/nfc'); await ad.page.locator('.list > div', { hasText: uid }).getByRole('button', { name: 'Chạm thử' }).click(); await ad.press('Tạo lần chạm'); const tap = await ad.page.getByRole('link', { name: 'Mở như vừa chạm' }).getAttribute('href');
const by = await person('buyer');
await by.go(tap); await by.see('Chạm thử thành công'); await by.go(tap); await by.see('Lần chạm này đã được dùng'); await by.go(tap.replace(/m=./, 'm=X')); await by.see('Tem này không hợp lệ');
await by.go('/tem-mau'); assert.ok(await by.page.locator('.tagc').count() > 15); await by.press('Chạm thử'); await by.see('Chạm thử thành công'); step('chạm NFC: đúng, lặp lại bị chặn, sửa bị chặn; trang tem để quét thử');

/* 6. Người mua: xem, hỏi, lưu, theo dõi */
for (const q of ['men+lam', 'lo+hoa+men+lam', 'LỌ+HOA', 'nguyen+van+dat']) { await by.go(`/tim?q=${q}`); await by.see('Lọ hoa men lam'.slice(0, q.startsWith('nguyen') ? 0 : 14) || 'Nguyễn Văn Đất'); } await by.go('/san-pham?nghe=gom'); await by.see('Lọ hoa men lam'); await by.go(`/p/${P2.code}`); await by.see('Có trong sổ hộ chiếu của CHẠM'); await by.shot('ho-chieu', true); assert.equal(await by.go('/p/ZZZZZ22222'), 200); await by.see('không có trong hệ thống');
await by.go('/san-pham/lo-hoa-men-lam'); await by.press('Hỏi xưởng về món này'); const dl = by.page.locator('dialog[open]'); await dl.locator('[name=message]').fill('Lọ này cao bao nhiêu ạ?'); await dl.locator('[name=name]').fill('Trần Minh'); await dl.locator('[name=contact]').fill('0905000111'); await dl.getByRole('button', { name: 'Gửi cho xưởng' }).click(); await by.see('Đã gửi cho xưởng');
await ow.go(`${B}/khach-hoi`); await ow.see('Lọ này cao bao nhiêu ạ?'); await ow.see('0905000111'); await ow.page.locator('[name=reply]').first().fill('Cao 24 cm bạn nhé.'); await ow.press('Gửi trả lời'); await ow.page.waitForTimeout(1000); await by.go('/san-pham/lo-hoa-men-lam'); await by.see('Cao 24 cm bạn nhé.'); assert.ok(!(await text(by, 'body')).includes('0905000111')); step('khách hỏi, xưởng trả lời, số điện thoại không lộ ra trang');
await signup(by, 'Trần Minh', 'minh@example.com', '/nha-ban/gom-nha-thao'); await by.press('Theo dõi'); await by.page.getByRole('button', { name: 'Đang theo dõi' }).waitFor(); await by.go('/san-pham/lo-hoa-men-lam'); await by.press('Lưu'); await by.page.getByRole('button', { name: 'Đã lưu' }).waitFor(); await by.go('/yeu-thich'); await by.see('Lọ hoa men lam');
for (const u of ['/gio', '/don']) assert.equal(await by.go(u), 404); assert.equal(await ow.go(`${B}/don`), 404); await by.go('/san-pham/lo-hoa-men-lam'); assert.ok(!/Vào giỏ|Mua ngay/.test(await text(by, 'body'))); step('theo dõi, lưu món, không còn phần mua bán');

/* 7. Sở hữu: nhận bằng mã, chứng minh, sang tên, mất mã */
await by.go(`/p/${P4.code}`); await by.page.getByLabel(/Mã sở hữu/).fill('AAAAAA'); await by.press('Đưa vào tủ đồ của tôi'); await by.see('Mã sở hữu chưa đúng'); await by.page.getByLabel(/Mã sở hữu/).fill(P4.claim.toLowerCase()); await by.press('Đưa vào tủ đồ của tôi'); await by.see('Món đồ đã vào tủ đồ của bạn');
await by.press('Mã xác nhận chủ, cho người mua quét'); await by.page.locator('dialog[open] svg').first().waitFor(); await by.shot('ma-chu');
const proof = await by.page.evaluate(() => { const b = document.querySelector('dialog[open]'); return b.innerHTML.includes('svg'); }); assert.ok(proof); await by.page.keyboard.press('Escape');
await by.press('Sang tên: tặng, bán lại'); await by.press('Tạo đường dẫn sang tên'); const gift = (await by.page.locator('dialog .hash').textContent()).replace(/^https?:\/\/[^/]+/, '');
const fr = await person('friend'); await signup(fr, 'Lê An', '0905111222', gift); await fr.shot('nhan-qua'); await fr.page.getByRole('button', { name: /Nhận/ }).last().click(); await fr.see('Món đồ đã vào tủ đồ của bạn'); await fr.go(gift); await fr.see('Đường dẫn không còn dùng được'); await by.go(`/p/${P4.code}`); await by.see('Món này đã có chủ'); await fr.go('/tu-do'); await fr.see('Lọ hoa men lam'); await fr.shot('tu-do', true); step('nhận bằng mã, mở mã xác nhận chủ, sang tên một lần');
await fr.go(`/p/${P5.code}`); await fr.press('Mất hộp, mất mã?'); await fr.page.locator('dialog[open] input[type=file]').setInputFiles([{ name: 'a.jpg', mimeType: 'image/jpeg', buffer: await pic(fr, 100) }]); await fr.page.locator('dialog[open] .pics img').first().waitFor(); await fr.page.locator('dialog[open] [name=note]').fill('Mua tại xưởng hôm 20/12, trả tiền mặt.'); await fr.press('Gửi cho xưởng'); await fr.page.waitForTimeout(1200); await fr.go(`/p/${P5.code}`); await fr.see('đang chờ xem');
await ow.go(`${B}/khach-hoi?muc=ma`); await ow.see('trả tiền mặt'); await ow.shot('mat-ma', true); await ow.press('Đúng khách của xưởng'); await ow.see('Đã đồng ý'); await fr.go(`/p/${P5.code}`); await fr.see('Món này đứng tên bạn'); step('mất hộp, mất mã: xưởng xác nhận thì món đồ đứng tên khách');

/* 8. Cộng đồng, bài viết, kiểm duyệt */
await by.go('/viet/moi'); await f(by, 'kind').selectOption('community'); await fill(by, { title: 'Cái âu trầu của bà ngoại', excerpt: 'Ai biết món này làm ở đâu không?', body: 'Nhà mình có cái âu bằng đồng, bà để lại. '.repeat(4) }); await by.press('Gửi duyệt'); await by.page.waitForURL(/\/viet\/[0-9a-f-]{36}/); await by.shot('viet', true);
await nu.go('/kham-pha?loai=community'); assert.ok(!(await text(nu)).includes('âu trầu')); await ad.go('/quan-tri/noi-dung?loc=pending'); await ad.page.getByText('Cái âu trầu của bà ngoại').first().click(); await ad.page.waitForURL('**/noi-dung/*-*'); await ad.press('Duyệt và đăng'); await ad.see('Xem trên trang'); await nu.go('/kham-pha?loai=community'); await nu.page.getByText('Cái âu trầu của bà ngoại').click(); await nu.page.waitForURL('**/bai/**'); const bai = new URL(nu.page.url()).pathname;
await fr.go(bai); await f(fr, 'body').fill('Giống đồ Đại Bái lắm.'); await fr.press('Gửi'); await fr.see('1 bình luận'); await fr.press('Hữu ích'); await fr.page.getByRole('button', { name: /Hữu ích \(1\)/ }).waitFor(); await by.go('/thong-bao'); await by.see('Lê An bình luận bài của bạn'); step('bài cộng đồng: gửi, duyệt, bình luận, thông báo');
await ow.go(`${B}/bai-viet/moi`); await fill(ow, { title: 'Mẻ lò tháng Chạp', body: 'Tháng này đỏ lò ba lần, lần nào cũng thức trắng. '.repeat(3) }); await ow.press('Gửi duyệt'); await ow.see('cần đủ tiếng Việt và tiếng Anh'); await ow.press('Dịch giúp các ô tiếng Anh còn trống'); await ow.page.getByText(/Đã điền \d+ ô/).waitFor(); await ow.press('Gửi duyệt'); await ow.page.waitForURL(/bai-viet\/[0-9a-f-]{36}/);
await ad.go('/quan-tri/noi-dung?loc=pending'); await ad.page.getByText('Mẻ lò tháng Chạp').first().click(); await ad.page.waitForURL('**/noi-dung/*-*'); await ad.press('Duyệt và đăng'); await ad.see('Xem trên trang'); await nu.go('/nha-ban/gom-nha-thao'); await nu.see('Mẻ lò tháng Chạp'); await by.go('/thong-bao'); await by.see('Bài mới: Mẻ lò tháng Chạp'); step('bài của xưởng cần hai thứ tiếng, người theo dõi được báo');
await ad.go('/quan-tri/noi-dung/moi'); await f(ad, 'kind').selectOption('guide'); await fill(ad, { title: 'Cẩm nang thử của CHẠM', body: 'Nội dung đủ dài để đăng thẳng lên trang Khám phá, không cần ai duyệt nữa vì người viết là quản trị.' }); await ad.page.getByRole('tab', { name: 'English' }).click(); await fill(ad, { titleEn: 'A test guide by CHAM', bodyEn: 'Long enough to be published straight away without another review because an admin wrote it.' }); await ad.press('Đăng bài'); await ad.see('Đã lưu.'); await nu.go('/kham-pha?loai=guide'); await nu.see('Cẩm nang thử của CHẠM'); step('ban biên tập đăng bài');

/* 9. Nhận diện bằng ảnh, không cần đăng nhập */
await nu.go('/nhan-dien'); await nu.page.locator('input[type=file]').setInputFiles([{ name: 'a.jpg', mimeType: 'image/jpeg', buffer: await pic(nu, 215) }]); await nu.see('Giống món nào nhất?'); await nu.page.getByText(/trên CHẠM/).first().waitFor(); await nu.page.getByRole('button', { name: /Lọ gốm men lam/ }).click(); await nu.shot('nhan-dien', true); assert.ok(await nu.page.locator('.pgrid a[href^="/san-pham/"]').count() > 0); step('nhận diện bằng ảnh, dẫn tới trang sản phẩm');

/* 10. Xem thử khu quản lý không cần tài khoản: xem được, không sửa được */
const gu = await person('xem-thu'); await gu.go('/xuong'); await gu.shot('xuong', true); await gu.page.getByRole('button', { name: 'Xem thử khu quản lý' }).first().click(); await gu.page.waitForURL('**/xuong/*'); await gu.shot('xem-thu'); const demo = new URL(gu.page.url()).pathname; await gu.go(`${demo}/nghe-nhan/moi`); await fill(gu, { name: 'Phá Phách' }); await gu.press('Lưu'); await gu.page.locator('.msg.err').first().waitFor(); await gu.go(`${demo}/nghe-nhan`); assert.ok(!(await text(gu)).includes('Phá Phách')); assert.equal(await gu.go(B), 404); assert.equal(await gu.go('/quan-tri'), 404); step('xem thử khu quản lý: chỉ xem');

/* 11. Báo cáo, thu hồi, khóa gói */
await fr.go(`/bao-cao?ma=${P3.code}`); await fr.page.getByLabel('Chuyện gì xảy ra?').selectOption('fake'); await fr.page.getByLabel('Kể thêm').fill('Mua ở chợ đêm, men khác hẳn ảnh.'); await fr.press('Gửi báo cáo'); await fr.see('Đã nhận báo cáo'); await ad.go('/quan-tri/bao-cao'); await ad.see('men khác hẳn ảnh');
await ow.go(`${B}/ho-chieu/${P1.code}`); await ow.press('Thu hồi'); await ow.page.locator('dialog[open]').getByLabel('Lý do').fill('Tem bị mất'); await ow.page.locator('dialog[open]').getByRole('button', { name: 'Thu hồi' }).click(); await ow.see('Khôi phục hộ chiếu'); await fr.go(`/p/${P1.code}`); await fr.see('Hộ chiếu đã bị thu hồi'); step('báo cáo và thu hồi');
await ad.go('/quan-tri/co-so'); await ad.page.getByText('Gốm nhà Thảo').first().click(); await ad.page.waitForURL('**/co-so/*-*'); await ad.page.getByLabel('Đặt gói').selectOption('export'); await ad.page.getByLabel('Số tháng').fill('6'); await ad.press('Áp dụng'); await ad.page.waitForTimeout(900); await ow.go(`${B}/goi`); assert.match(await text(ow), /Export/); step('quản trị đặt gói cho nhà bán');

await ow.go(`${B}/ho-chieu/${P6.code}`); await f(ow, 'note').fill('Bán cho cô Lan'); await ow.press('Lưu ghi chú'); await ow.see('Đã lưu ghi chú'); await ow.go(`${B}/tro-giup`); await f(ow, 'topic').selectOption('nfc'); await fill(ow, { detail: 'Cần 50 chip trước Tết' }); await ow.press('Gửi'); await ow.see('Đã gửi. CHẠM sẽ gọi lại'); await ad.go('/quan-tri/bao-cao'); await ad.see('Cần 50 chip trước Tết'); step('ghi chú riêng từng chiếc, nhờ CHẠM giúp');
await by.go(bai); await by.press('Báo xấu'); await by.see('Đã báo cho CHẠM'); await ad.go('/quan-tri'); await ad.see('Bình luận bị báo xấu'); await ad.go('/quan-tri/binh-luan?loc=bao'); await ad.press('Ẩn'); await ad.see('Không có bình luận nào bị báo xấu'); await by.go(bai); assert.ok(!(await text(by)).includes('Giống đồ Đại Bái')); step('báo xấu và ẩn bình luận');
await ad.go(`/quan-tri/san-pham/${pid}`); await ad.press('Gỡ khỏi trang'); await ad.page.locator('dialog[open]').getByLabel(/Lý do/).fill('Ảnh chưa đúng món'); await ad.page.locator('dialog[open]').getByRole('button', { name: 'Gỡ khỏi trang' }).click(); await ad.page.locator('dialog[open]').waitFor({ state: 'hidden' }); await ad.page.locator('.bar .tag').filter({hasText:'Cần sửa'}).waitFor(); await ad.page.locator('.msg.info').filter({hasText:'Ảnh chưa đúng món'}).waitFor(); assert.equal(await nu.go('/san-pham/lo-hoa-men-lam'), 404); assert.equal(await nu.go(`/p/${P6.code}`), 200); await ow.go(`${B}/san-pham/${pid}?sua=1`); await ow.see('Ảnh chưa đúng món'); await ow.press('Gửi duyệt'); await ow.see('CHẠM đang duyệt'); await ad.go(`/quan-tri/san-pham/${pid}`); await ad.press('Duyệt và đăng'); await ad.page.getByRole('link',{name:'Xem trang công khai'}).waitFor(); await ad.see('Gỡ khỏi trang'); assert.equal(await nu.go('/san-pham/lo-hoa-men-lam'), 200);
await ad.go('/quan-tri/nhat-ky'); for (const x of ['Gỡ sản phẩm: Lọ hoa men lam', 'Ẩn bình luận', 'Duyệt phần sửa của xưởng: Gốm nhà Thảo']) await ad.see(x); for (const g of ['starter', 'pro', 'export', 'thu']) assert.equal(await ad.go(`/quan-tri/co-so?goi=${g}`), 200); step('gỡ sản phẩm rồi đăng lại cùng đường dẫn, nhật ký, lọc theo gói');

/* 12. Quyền truy cập, đăng xuất, đăng nhập */
assert.equal(await by.go('/quan-tri'), 404); assert.equal(await by.go(B), 404); assert.equal(await by.go(`/in/${lo}`), 404); assert.equal((await by.ctx.request.get(`${B}/ho-chieu/lo/${lo}/tep`)).status(), 404); step('người khác không xem được khu quản lý');
await ow.go(`${B}/thanh-vien`); await ow.press('Mời thành viên'); await ow.press('Tạo lời mời'); const inv = (await ow.page.locator('dialog .hash').textContent()).replace(/^https?:\/\/[^/]+/, ''); await fr.go(inv); await fr.press('Tham gia'); await fr.page.waitForURL(`**${B}`); await fr.go(`${B}/ho-so`); await fr.see('Trang này chỉ chủ xưởng sửa được'); step('mời thành viên, giới hạn quyền');
await by.go('/tai-khoan'); await by.shot('toi', true); await by.press('Đăng xuất'); await by.page.waitForURL('**/dang-nhap'); await by.go('/tu-do'); assert.match(by.page.url(), /dang-nhap/);
await by.page.getByLabel('Số điện thoại hoặc email').fill('MINH@example.com'); await by.page.getByLabel('Mật khẩu', { exact: true }).fill('sai-mat-khau'); await by.press('Đăng nhập'); await by.see('chưa đúng'); await by.page.getByLabel('Mật khẩu', { exact: true }).fill(PW); await by.press('Đăng nhập'); await by.page.waitForURL('**/tu-do'); step('đăng xuất, sai mật khẩu, đăng nhập lại, quay về đúng trang');
await ad.go('/quan-tri/nguoi-dung?q=minh'); await ad.press('Sửa'); await ad.press('Tạo link đặt lại mật khẩu'); await ad.press('Đã xác minh, tạo đường dẫn'); const rs = (await ad.page.locator('dialog .hash').textContent()).replace(/^https?:\/\/[^/]+/, ''); const nw = await person('reset'); await nw.go(rs); await nw.page.getByLabel('Mật khẩu mới', { exact: true }).fill('mat-khau-moi-1'); await nw.press('Lưu và đăng nhập'); await nw.page.waitForURL((u) => !u.pathname.includes('dat-lai')); await nw.go(rs); await nw.page.getByLabel('Mật khẩu mới', { exact: true }).fill('mat-khau-moi-2'); await nw.press('Lưu và đăng nhập'); await nw.page.locator('.msg.err').first().waitFor(); step('đặt lại mật khẩu một lần');
await ad.go('/quan-tri/lang-nghe'); await ad.page.getByText('Bát Tràng').first().click(); await ad.see('Ban quản lý làng'); await ad.page.getByLabel('Số điện thoại hoặc email').fill('0905111222'); await ad.press('Thêm người xem'); await ad.page.getByText(/đã xem được số liệu/).first().waitFor(); assert.equal(await fr.go('/lang'), 200); await fr.see('Gốm nhà Thảo'); step('ban quản lý làng xem số liệu');
const so = await nu.ctx.request.get('/giai-thich-cham.pdf'); assert.equal(so.headers()['content-type'], 'application/pdf'); await ad.go('/quan-tri/ket-noi'); await ad.press('Thử AI'); await ad.page.getByText(/AI trả lời/).first().waitFor(); step('PDF giải thích mở được, thử AI');

/* 13. Mở mọi màn còn lại, điện thoại rồi máy tính, tiếng Việt rồi tiếng Anh */
const list = [[ow, [B, `${B}/san-pham`, `${B}/san-pham/${pid}?sua=1`, `${B}/san-pham/moi`, `${B}/ho-chieu`, `${B}/them`, `${B}/nghe-nhan`, `${B}/ho-so`, `${B}/thong-ke`, `${B}/khach-hoi?muc=xong`, `${B}/bai-viet`, `${B}/thanh-vien`, `${B}/goi`, `${B}/tro-giup`, '/thong-bao', '/tin-nhan']], [ad, ['/quan-tri', '/quan-tri/danh-ba', '/quan-tri/ket-noi', '/quan-tri/san-pham', '/quan-tri/co-so', '/quan-tri/noi-dung', '/quan-tri/them', '/quan-tri/nguoi-dung', '/quan-tri/lang-nghe', '/quan-tri/lang-nghe/moi', '/quan-tri/nfc', '/quan-tri/goi', '/quan-tri/bao-cao', '/quan-tri/nhat-ky', '/quan-tri/binh-luan', '/quan-tri/cai-dat']], [fr, ['/', '/tu-do', '/tai-khoan', '/viet', '/viet/moi', '/yeu-thich', `/p/${P4.code}`, '/nha-ban/gom-ben-lam', '/san-pham/binh-gom-men-lam-ve-sen', '/kham-pha', '/lang-nghe/van-phuc', '/lang-nghe', '/kham-pha/lich', '/huong-dan', '/huong-dan/xuong', '/nhan-dien', '/tin-nhan', '/hoi-dap']]];
for (const [w, h] of [[390, 844], [1440, 900]]) for (const [p, us] of list) { await p.page.setViewportSize({ width: w, height: h }); for (const l of p === ad ? ['vi'] : ['vi', 'en']) { await p.ctx.addCookies([{ name: 'cham_l', value: l, url: BASE }]); for (const u of us) { const s = await p.go(u); if (s !== 200) problems.push(`${s} ${u}`); if (l === 'en') { const v = (await text(p, 'body')).match(/(?:^|\n)(Chưa có|Lưu nháp|Gửi duyệt|Xem tất cả|Đăng nhập|Sản phẩm|Hộ chiếu|Trang chủ)(?=\n|$)/); if (v) problems.push(`còn tiếng Việt ở ${u}: ${v[1]}`); } await p.shot(`${w}-${l}-${u.replace(/^\//, '').replace(/[/?=]/g, '_').replace(pid, 'id')}`, true); } } }
step('mở hết các màn');
// A real user following a demo workshop must veto the whole cleanup. Remove
// this deliberately created fixture interaction, then exercise the pure scope.
await fr.ctx.addCookies([{ name: 'cham_l', value: 'vi', url: BASE }]); await fr.go('/nha-ban/gom-ben-lam'); await fr.press('Theo dõi'); await fr.page.getByRole('button', { name: 'Đang theo dõi', exact: true }).waitFor();
await ad.ctx.addCookies([{ name: 'cham_l', value: 'vi', url: BASE }]); await ad.go('/quan-tri/cai-dat'); await ad.press('Xóa dữ liệu minh họa'); await ad.see('Chặn xóa: có liên kết với dữ liệu thật'); await ad.see('Theo dõi người dùng thật: 1'); assert.equal(await ad.page.locator('dialog[open]').getByRole('button', {name:'Xóa',exact:true}).count(),0); assert.equal(await nu.go('/nha-ban/gom-ben-lam'),200);
await fr.go('/nha-ban/gom-ben-lam'); await fr.press('Đang theo dõi'); await fr.page.getByRole('button', { name: 'Theo dõi', exact: true }).waitFor(); step('xem trước dọn mẫu: chặn tương tác thật; bỏ tương tác thử rồi xem lại');
await ad.go('/quan-tri/cai-dat'); await ad.press('Xóa dữ liệu minh họa'); await ad.see('Đây là bản xem trước, chưa xóa gì.'); await ad.press('Xóa'); await ad.page.getByRole('button', { name: 'Tạo dữ liệu minh họa' }).waitFor(); assert.equal(await nu.go('/nha-ban/gom-ben-lam'), 404); assert.equal(await nu.go('/nha-ban/gom-nha-thao'), 200); await nu.go('/kham-pha'); assert.ok(!(await text(nu, 'body')).includes('dữ liệu minh họa')); assert.equal(await nu.go('/'), 200); step('xóa dữ liệu minh họa: dữ liệu thật còn nguyên, dòng chân trang tự mất');
await browser.close(); fake.close();
if (problems.length) { console.log('\nCẦN XEM:\n' + [...new Set(problems)].join('\n')); process.exit(1); }
console.log('\nTất cả đều chạy.');
