// Run against a local CHẠM server: BASE=http://127.0.0.1:3112 CHROME=... node tests/buyer-return.e2e.mjs
import assert from 'node:assert/strict';
import { mkdirSync } from 'node:fs';
import { chromium, devices } from '@playwright/test';
const base = process.env.BASE ?? 'http://localhost:3112';
const browser = await chromium.launch({ executablePath: process.env.CHROME || undefined });
const shots = process.env.SHOTS;
if (shots) mkdirSync(shots, { recursive: true });
try {
  for (const [viewport, options] of [['desktop', { viewport: { width: 1366, height: 900 } }], ['phone', { ...devices['iPhone 13'], defaultBrowserType: undefined }]]) {
    const ctx = await browser.newContext({ ...options, baseURL: base });
    const page = await ctx.newPage();
    await ctx.addCookies([{ name: 'cham_l', value: 'vi', url: base }]);
    await page.goto('/dang-nhap?tiep=%2Fp%2FKJKUJ26H9V#chu');
    const browse = page.getByRole('link', { name: 'Xem trước, đăng nhập sau', exact: true });
    assert.equal(await browse.getAttribute('href'), '/p/KJKUJ26H9V');
    await page.locator('details.pop summary').click();
    await page.getByRole('button', { name: 'Tiếng Việt', exact: true }).waitFor();
    await page.getByRole('button', { name: 'English', exact: true }).click();
    const en = page.getByRole('link', { name: 'Look around first', exact: true });
    await en.waitFor();
    assert.equal(await en.getAttribute('href'), '/p/KJKUJ26H9V');
    if (shots) await page.screenshot({ path: `${shots}/login-${viewport}-en.png` });
    await page.locator('details.pop summary').click();
    await page.getByRole('button', { name: 'Tiếng Việt', exact: true }).click();
    await browse.waitFor();
    if (shots) await page.screenshot({ path: `${shots}/login-${viewport}-vi.png` });
    await browse.click();
    await page.waitForURL('**/p/KJKUJ26H9V');
    for (const target of ['//evil.invalid', '/.//evil.invalid', '/tu-do', '/dang-nhap']) {
      await page.goto(`/dang-nhap?tiep=${encodeURIComponent(target)}`);
      assert.equal(await browse.getAttribute('href'), '/', target);
    }
    await page.goto('/dang-nhap');
    assert.equal(await browse.getAttribute('href'), '/');
    await ctx.close();
    console.log(`✓ ${viewport}: passport return, safe fallback, bilingual language menu`);
  }
} finally { await browser.close(); }
