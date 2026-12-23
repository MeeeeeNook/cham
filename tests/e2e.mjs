// Chạy hết các luồng chính trên khung điện thoại.
// Cần một cơ sở dữ liệu trống và máy chủ đang chạy: BASE=http://localhost:3100 SETUP_TOKEN=... ADMIN_CODES=MA1,MA2 node tests/e2e.mjs
import { chromium, devices } from '@playwright/test';
import assert from 'node:assert/strict';
import { mkdirSync } from 'node:fs';

const BASE = process.env.BASE ?? 'http://localhost:3100', SHOT = process.env.SHOTS;
if (SHOT) mkdirSync(SHOT, { recursive: true });
const browser = await chromium.launch({ executablePath: process.env.CHROME || undefined });
const problems = [];
async function person(name) {
  const ctx = await browser.newContext({ ...devices['iPhone 13'], defaultBrowserType: undefined, baseURL: BASE, locale: 'vi-VN' });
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
async function signup(p, name, phone, next = '/kham-pha') {
  await p.go(`/dang-ky?tiep=${next}`);
  await p.page.getByLabel('Họ tên').fill(name); await p.page.getByLabel('Số điện thoại hoặc email').fill(phone); await p.page.getByLabel('Mật khẩu', { exact: true }).fill(PW);
  await p.page.getByRole('checkbox').check(); await p.press('Tạo tài khoản');
  await p.page.waitForURL((u) => u.pathname === next); await p.page.waitForLoadState("networkidle");
}
// ảnh thử vẽ bằng canvas
const pic = async (p, hue) => Buffer.from((await p.page.evaluate((h) => { const c = document.createElement('canvas'); c.width = 1200; c.height = 1200; const g = c.getContext('2d'); g.fillStyle = `hsl(${h} 30% 88%)`; g.fillRect(0, 0, 1200, 1200); g.fillStyle = `hsl(${h} 45% 38%)`; g.beginPath(); g.ellipse(600, 680, 300, 360, 0, 0, 7); g.fill(); g.fillRect(500, 220, 200, 200); return c.toDataURL('image/jpeg', .8); }, hue)).split(',')[1], 'base64');

/* 1. Quản trị */
const ad = await person('admin');
assert.equal((await ad.page.goto('/', { waitUntil: 'domcontentloaded' })).status(), 200); assert.match(await ad.page.title(), /CHẠM/); step('trang giới thiệu vẫn ở địa chỉ gốc');
assert.equal(await ad.go('/quan-tri'), 200); assert.match(ad.page.url(), /dang-nhap/); step('chưa đăng nhập thì bị đưa sang đăng nhập');
await ad.go('/khoi-tao'); await ad.page.getByLabel('Mã khởi tạo').fill('sai'); await ad.page.getByLabel('Họ tên').fill('Quản Trị'); await ad.page.getByLabel('Số điện thoại hoặc email').fill('admin@cham.test'); await ad.page.getByLabel('Mật khẩu', { exact: true }).fill(PW); await ad.press('Nhận quyền quản trị'); await ad.see('Mã khởi tạo chưa đúng');
await ad.page.getByLabel('Mã khởi tạo').fill(process.env.SETUP_TOKEN); await ad.press('Nhận quyền quản trị'); await ad.page.waitForURL('**/quan-tri'); step('khởi tạo quản trị viên đầu tiên');
const cd = async (p, code, name, who, pw) => { assert.equal(await p.go('/khoi-tao'), 200); await p.page.getByLabel('Mã khởi tạo').fill(code); await p.page.getByLabel('Họ tên').fill(name); await p.page.getByLabel('Số điện thoại hoặc email').fill(who); await p.page.getByLabel('Mật khẩu', { exact: true }).fill(pw); await p.press('Nhận quyền quản trị'); };
const [C1, C2] = process.env.ADMIN_CODES.split(','), a2 = await person('admin2');
await cd(a2, process.env.SETUP_TOKEN, 'Kẻ lạ', 'la@cham.test', PW); await a2.see('chưa đúng hoặc đã dùng');
await cd(a2, C1, 'Kẻ lạ', 'admin@cham.test', 'doan-bua-123'); await a2.see('Nhập đúng mật khẩu của tài khoản đó');
await cd(a2, C1.toLowerCase(), 'Cẩm Phúc', 'phuc@cham.test', PW); await a2.page.waitForURL('**/quan-tri');
const a3 = await person('admin3'); await cd(a3, C1, 'Hảo', 'hao@cham.test', PW); await a3.see('chưa đúng hoặc đã dùng');
await signup(a3, 'Hảo', 'hao@cham.test'); await cd(a3, C2, 'Hảo', 'hao@cham.test', PW); await a3.page.waitForURL('**/quan-tri');
assert.equal(await a3.go('/khoi-tao'), 404); step('mã quản trị: mỗi mã một lần, không chiếm được tài khoản người khác, hết mã thì đóng trang');
await ad.go('/quan-tri/cai-dat'); await ad.press('Tạo dữ liệu mẫu'); await ad.see('Ghi lại, mật khẩu chỉ hiện một lần'); await ad.shot('ad-cai-dat', true); step('tạo dữ liệu mẫu');
await ad.page.getByLabel('Ngân hàng').selectOption('970422'); await ad.page.getByLabel('Số tài khoản').fill('0123456789'); await ad.page.getByLabel('Chủ tài khoản').fill('Nhom Cham'); await ad.press('Lưu'); await ad.see('Đã lưu.');
await ad.go('/quan-tri/lang-nghe'); await ad.see('Bát Tràng');

/* 2. Cơ sở mở, chờ duyệt, được duyệt */
const ow = await person('owner');
await signup(ow, 'Nguyễn Thị Thảo', '0912 345 678', '/xuong/mo');
await ow.page.getByLabel('Tên cơ sở').fill('Gốm nhà Thảo'); await ow.page.getByLabel('Nghề', { exact: true }).selectOption('gom'); await ow.page.getByLabel('Làng nghề').selectOption({ label: 'Bát Tràng, Hà Nội' }); await ow.page.getByLabel('Tỉnh, thành phố').selectOption('Hà Nội'); await ow.page.getByLabel('Địa chỉ xưởng').fill('Xóm 5, Bát Tràng'); await ow.shot('xuong-mo', true);
await ow.press('Gửi hồ sơ'); await ow.page.waitForURL('**/xuong/gom-nha-thao'); await ow.see('Hồ sơ đang chờ duyệt'); step('mở cơ sở');
await ow.go('/xuong/gom-nha-thao/ho-chieu/cap'); await ow.see('Chờ duyệt cơ sở');
await ad.go('/quan-tri/co-so?loc=pending'); await ad.page.getByText('Gốm nhà Thảo').click(); await ad.page.waitForURL('**/co-so/*-*'); await ad.shot('ad-co-so'); await ad.press('Duyệt'); await ad.see('Đang hoạt động'); step('quản trị duyệt');

/* 3. Sản phẩm, hộ chiếu, tem */
const B = '/xuong/gom-nha-thao';
await ow.go(`${B}/nghe-nhan/moi`); await ow.page.getByLabel('Tên', { exact: true }).fill('Nguyễn Văn Đất'); await ow.press('Lưu'); await ow.page.waitForURL('**/nghe-nhan'); await ow.see('Nguyễn Văn Đất');
await ow.go(`${B}/san-pham/moi`); await ow.page.locator('input[type=file]').first().setInputFiles([{ name: 'a.jpg', mimeType: 'image/jpeg', buffer: await pic(ow, 215) }, { name: 'b.jpg', mimeType: 'image/jpeg', buffer: await pic(ow, 25) }]);
await ow.page.locator('.pics img').nth(1).waitFor();
await ow.page.getByLabel('Tên sản phẩm').fill('Lọ hoa men lam'); await ow.press('Đăng'); await ow.see('Bạn chưa nhập chất liệu'); assert.equal(await ow.page.getByLabel('Tên sản phẩm').inputValue(), 'Lọ hoa men lam');
await ow.page.getByLabel('Chất liệu').fill('Đất sét trắng, men tro'); await ow.page.getByLabel('Người làm').selectOption({ label: 'Nguyễn Văn Đất' }); await ow.page.getByLabel(/Câu chuyện/).fill('Lọ chuốt tay.\nVẽ sen dưới men.'); await ow.page.getByRole('checkbox').check(); await ow.page.getByLabel('Giá (đồng)').fill('350.000'); await ow.page.getByLabel('Số lượng còn').fill('5'); await ow.shot('sp-moi', true);
await ow.press('Đăng'); await ow.page.waitForURL(/san-pham\/[0-9a-f-]{36}/); await ow.shot('sp-xuong'); const pid = ow.page.url().split('/').pop(); step('đăng sản phẩm, lỗi thì giữ lại chữ đã nhập');
await ow.go(`${B}/ho-chieu/cap?sp=${pid}`); await ow.page.getByLabel('Số chiếc').fill('11'); await ow.press('Cấp hộ chiếu'); await ow.see('Gói Dùng thử còn 10'); await ow.page.getByLabel('Số chiếc').fill('4'); await ow.shot('cap'); await ow.press('Cấp hộ chiếu'); await ow.page.waitForURL('**/lo/**'); await ow.see('Đã cấp 4 hộ chiếu'); await ow.shot('lo'); step('cấp hộ chiếu, chặn vượt hạn mức');
const lo = ow.page.url().match(/lo\/([0-9a-f-]+)/)[1];
const csv = await (await ow.ctx.request.get(`${B}/ho-chieu/lo/${lo}/tep`)).text(); const rows = csv.trim().split('\r\n').slice(1).map((l) => l.split('","').map((c) => c.replace(/"/g, ''))); assert.equal(rows.length, 4); const [P1, P2, P3] = rows.map((r) => ({ code: r[2], claim: r[3] }));
await ow.go(`/in/${lo}`); assert.equal(await ow.page.locator('.label').count(), 4); await ow.shot('in-tem'); if (SHOT) await ow.page.pdf({ path: `${SHOT}/tem.pdf`, format: 'A4' }).catch(() => {}); step('in tem, tải CSV');

/* 4. Gói và NFC */
await ow.go(`${B}/goi`); await ow.shot('goi', true); await ow.press('Đăng ký Pro'); await ow.see('Chờ thanh toán gói Pro'); await ow.shot('goi-cho', true);
await ad.go('/quan-tri/goi'); await ad.press('Bật gói'); await ad.page.getByRole('button', { name: /Đã nhận 4\.900\.000/ }).click(); await ad.see('Không có gì chờ xử lý'); step('đăng ký và bật gói');
await ad.go('/quan-tri/nfc'); await ad.press('Tạo tem thử, không cần chip'); await ad.page.locator('dialog[open]').getByLabel('Cơ sở').selectOption({ label: 'Gốm nhà Thảo' }); await ad.press('Tạo tem thử'); const made = await ad.page.getByText(/Đã tạo tem thử/).first().textContent(); const uid = made.match(/FF[0-9A-F]{12}/)[0];
await ow.go(`${B}/ho-chieu/${P1.code}`); await ow.shot('hc-xuong', true); await ow.press('Gắn tem NFC'); await ow.page.getByLabel('Số chip').fill(uid); await ow.press('Gắn vào hộ chiếu này'); await ow.see(uid);
await ad.go('/quan-tri/nfc'); await ad.shot('ad-nfc'); await ad.page.locator('.list > div', { hasText: uid }).getByRole('button', { name: 'Chạm thử' }).click(); await ad.press('Tạo lần chạm'); const tap = await ad.page.getByRole('link', { name: 'Mở như vừa chạm' }).getAttribute('href');
const by = await person('buyer');
await by.go(tap); await by.see('Tem thử hoạt động đúng'); await by.go(tap); await by.see('Lần chạm này đã được dùng'); await by.shot('tem-lap'); await by.go(tap.replace(/m=./, 'm=X')); await by.see('Tem này không hợp lệ'); step('chạm NFC: đúng, lặp lại bị chặn, sửa bị chặn');

/* 5. Người mua */
await by.go('/kham-pha'); await by.shot('kham-pha', true); await by.go('/tim?q=men+lam'); await by.see('Lọ hoa men lam'); await by.shot('cho');
await by.go(`/p/${P2.code}`); await by.see('Có trong sổ hộ chiếu của CHẠM'); await by.shot('ho-chieu', true); await by.go(`/p/${P2.code}?lang=en`); await by.see('Digital craft passport'); assert.equal(await by.go('/p/ZZZZZ22222'), 200); await by.see('không có trong hệ thống');
await signup(by, 'Trần Minh', 'minh@example.com', `/san-pham/${pid}`); await by.shot('san-pham', true); await by.page.getByRole('button', { name: 'Thêm', exact: true }).click(); await by.press('Mua ngay'); await by.page.waitForURL('**/gio');
await by.page.getByLabel('Số điện thoại').fill('0987654321'); await by.page.getByLabel('Tỉnh, thành phố').selectOption('Đà Nẵng'); await by.page.getByLabel('Địa chỉ').fill('12 Lê Lợi, Hải Châu'); await by.shot('gio', true); await by.press('Đặt hàng'); await by.page.waitForURL('**/don/CH*'); const oc = by.page.url().match(/CH\w+/)[0]; await by.shot('don-moi', true); step(`đặt đơn ${oc}`);
await ow.go(`/xuong/don/${oc}`); await ow.shot('xuong-don', true); await ow.press('Nhận đơn'); await ow.page.getByRole('heading', { name: 'Gửi hàng' }).waitFor(); await ow.shot('gui-hang', true); await ow.press('Đã gửi hàng'); await ow.see('Xác nhận đã giao xong');
await by.go(`/don/${oc}`); await by.press('Tôi đã nhận hàng'); await by.see('Hoàn tất').catch(() => {}); await by.page.getByRole('button', { name: 'Đánh giá' }).click(); await by.page.locator('label[aria-label="5 sao"]').click(); await by.page.getByLabel(/Nhận xét/).fill('Đẹp, gói kỹ.'); await by.press('Gửi đánh giá'); await by.see('Cảm ơn bạn đã đánh giá');
await by.go('/tu-do'); assert.equal(await by.page.locator('.prod').count(), 2); await by.shot('tu-do'); await by.go(`/san-pham/${pid}`); await by.see('Đẹp, gói kỹ.'); await by.see('3 món'); step('giao hàng, hộ chiếu sang tên, đánh giá, trừ kho');

/* 6. Sở hữu và chuyển nhượng */
await by.go(`/p/${rows[3][2]}`); await by.page.getByText('Đây là đồ của tôi').click(); await by.page.getByLabel('Mã sở hữu').fill('AAAAAA'); await by.press('Đưa vào tủ đồ'); await by.see('Mã sở hữu chưa đúng'); await by.page.getByLabel('Mã sở hữu').fill(rows[3][3].toLowerCase()); await by.press('Đưa vào tủ đồ'); await by.see('Món đồ đã vào tủ đồ của bạn');
await by.press('Chuyển cho người khác'); await by.press('Tạo đường dẫn'); const gift = (await by.page.locator('dialog .hash').textContent()).replace(/^https?:\/\/[^/]+/, '');
const fr = await person('friend'); await signup(fr, 'Lê An', '0905111222', gift); await fr.shot('nhan-qua'); await fr.press('Nhận vào tủ đồ của tôi'); await fr.see('Món đồ đã vào tủ đồ của bạn'); await fr.go(gift); await fr.see('Đường dẫn không còn dùng được'); step('nhận bằng mã sở hữu, tặng lại, đường dẫn dùng một lần');

/* 7. Báo cáo, thu hồi */
await fr.go(`/bao-cao?ma=${P3.code}`); await fr.page.getByLabel('Chuyện gì xảy ra?').selectOption('fake'); await fr.page.getByLabel('Kể thêm').fill('Mua ở chợ đêm, men khác hẳn ảnh.'); await fr.press('Gửi báo cáo'); await fr.see('Đã nhận báo cáo'); await ad.go('/quan-tri/bao-cao'); await ad.see('men khác hẳn ảnh'); await ad.shot('ad-bao-cao');
await ow.go(`${B}/ho-chieu/${P1.code}`); await ow.press('Thu hồi'); await ow.page.locator('dialog[open]').getByLabel('Lý do').fill('Tem bị mất'); await ow.page.locator('dialog[open]').getByRole('button', { name: 'Thu hồi' }).click(); await ow.see('Khôi phục hộ chiếu'); await fr.go(`/p/${P1.code}`); await fr.see('Hộ chiếu đã bị thu hồi'); step('báo cáo và thu hồi');

/* 8. Quyền truy cập, đăng xuất, đăng nhập */
assert.equal(await by.go('/quan-tri'), 404); assert.equal(await by.go(B), 404); assert.equal(await by.go(`/in/${lo}`), 404); assert.equal((await by.ctx.request.get(`${B}/ho-chieu/lo/${lo}/tep`)).status(), 404); assert.equal((await fr.go(`/don/${oc}`)), 404); step('người khác không xem được khu vực cơ sở, quản trị, đơn hàng');
await ow.go(`${B}/thanh-vien`); await ow.press('Mời thành viên'); await ow.press('Tạo lời mời'); const inv = (await ow.page.locator('dialog .hash').textContent()).replace(/^https?:\/\/[^/]+/, ''); await fr.go(inv); await fr.press('Tham gia'); await fr.page.waitForURL(`**${B}`); await fr.go(`${B}/ho-so`); await fr.see('Chỉ chủ cơ sở sửa được'); step('mời thành viên, giới hạn quyền');
await by.go('/tai-khoan'); await by.shot('toi', true); await by.press('Đăng xuất'); await by.page.waitForURL('**/dang-nhap'); await by.shot('dang-nhap'); await by.go('/tu-do'); assert.match(by.page.url(), /dang-nhap/);
await by.page.getByLabel('Số điện thoại hoặc email').fill('MINH@example.com'); await by.page.getByLabel('Mật khẩu', { exact: true }).fill('sai-mat-khau'); await by.press('Đăng nhập'); await by.see('chưa đúng'); await by.page.getByLabel('Mật khẩu', { exact: true }).fill(PW); await by.press('Đăng nhập'); await by.page.waitForURL('**/tu-do'); step('đăng xuất, sai mật khẩu, đăng nhập lại đúng chỗ cũ');
await ad.go('/quan-tri/nguoi-dung?q=minh'); await ad.press('Sửa'); await ad.press('Tạo link đặt lại mật khẩu'); await ad.press('Đã xác minh, tạo đường dẫn'); const rs = (await ad.page.locator('dialog .hash').textContent()).replace(/^https?:\/\/[^/]+/, ''); const nw = await person('reset'); await nw.go(rs); await nw.page.getByLabel('Mật khẩu mới', { exact: true }).fill('mat-khau-moi-1'); await nw.press('Lưu và đăng nhập'); await nw.page.waitForURL('**/kham-pha'); await by.go('/tu-do'); assert.match(by.page.url(), /dang-nhap/); step('đặt lại mật khẩu, thiết bị cũ bị đăng xuất');

/* 9. Mở mọi màn còn lại */
for (const [p, list] of [[ow, [B, `${B}/san-pham`, `${B}/san-pham/${pid}?sua=1`, `${B}/ho-chieu`, `${B}/don`, `${B}/them`, `${B}/nghe-nhan`, `${B}/ho-so`, `${B}/thong-ke`, '/thong-bao']], [ad, ['/quan-tri', '/quan-tri/them', '/quan-tri/don', '/quan-tri/nguoi-dung', '/quan-tri/lang-nghe', '/quan-tri/lang-nghe/moi']], [nw, ['/lang-nghe', '/lang-nghe/bat-trang', '/co-so/gom-nha-thao', '/co-so/gom-ben-lam-mau', '/bang-gia', '/dieu-khoan', '/nhan-dien', '/yeu-thich', '/don', '/quet', '/quen-mat-khau']]])
  for (const u of list) { const s = await p.go(u); if (s !== 200) problems.push(`${s} ${u}`); await p.shot(u.replace(/^\//, '').replace(/[/?=]/g, '_').replace(pid, 'id'), true); }
step('mở hết các màn');
await ad.go('/quan-tri/cai-dat'); await ad.press('Xóa dữ liệu mẫu'); await ad.press('Xóa'); await ad.page.getByRole('button', { name: 'Tạo dữ liệu mẫu' }).waitFor(); assert.equal(await nw.go('/co-so/gom-ben-lam-mau'), 404); assert.equal(await nw.go('/co-so/gom-nha-thao'), 200); step('xóa dữ liệu mẫu, dữ liệu thật còn nguyên');
await browser.close();
if (problems.length) { console.log('\nCẦN XEM:\n' + [...new Set(problems)].join('\n')); process.exit(1); }
console.log('\nTất cả đều chạy.');
