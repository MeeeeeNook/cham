// Target only a local server with the synthetic DB fixture enabled.
import assert from 'node:assert/strict';
import { chromium } from '@playwright/test';
const base = process.env.BASE || 'http://127.0.0.1:3126';
assert.equal(new URL(base).hostname, '127.0.0.1');
const b = await chromium.launch({ executablePath: process.env.CHROME, args: ['--no-sandbox', '--disable-dev-shm-usage'] });
try {
  const ctx = await b.newContext({ viewport: { width: 390, height: 844 } });
  await ctx.addCookies([{ name: 'cham_l', value: 'en', url: base }]);
  const page = await ctx.newPage();
  await page.goto(base + '/bai/public-test', { waitUntil: 'domcontentloaded' });
  await page.getByText('Bài công khai', { exact: true }).waitFor();
  const click = page.getByRole('button', { name: 'Translate to English', exact: true });
  await click.click();
  if (process.env.TRANSLATION_OFF) {
    await page.getByText('Translation is not switched on yet.').waitFor();
  } else {
    await page.getByText('Public article comment.', { exact: true }).waitFor();
    await page.getByText('Bài công khai', { exact: true }).waitFor();
    await page.getByRole('button', { name: 'Hide translation' }).click();
    assert.equal(await page.getByText('Public article comment.', { exact: true }).count(), 0);
    await page.getByRole('button', { name: 'Show translation' }).click();
    await page.getByText('Public article comment.', { exact: true }).waitFor();
    await page.reload({ waitUntil: 'domcontentloaded' });
    await page.getByRole('button', { name: 'Translate to English', exact: true }).click();
    await page.getByText('Public article comment.', { exact: true }).waitFor();
    await page.goto(base + '/nha-ban/one', { waitUntil: 'domcontentloaded' });
    await page.getByText('Bát nào?', { exact: true }).first().waitFor();
    await page.getByRole('button', { name: 'Translate to English', exact: true }).first().click();
    await page.getByText('Which bowl?', { exact: false }).first().waitFor();
    await page.getByText('A ceramic bowl.', { exact: false }).first().waitFor();
    assert.equal(await page.getByText('secret@example.invalid').count(), 0);
    assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth));
  }
  await ctx.addCookies([{ name: 'cham_l', value: 'vi', url: base }]);
  await page.goto(base + '/bai/public-test', { waitUntil: 'domcontentloaded' });
  assert.equal(await page.getByRole('button', { name: 'Translate to English' }).count(), 0);
  console.log('Public translation UI: mobile English opt-in, original retained, Vietnamese hidden, provider disabled verified when requested');
} finally { await b.close(); }
