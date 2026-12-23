import test from 'node:test';
import assert from 'node:assert/strict';
import { FAQ_GROUPS, faqMatches } from '../src/lib/faq';

test('FAQ has all 30 new questions plus six preserved unique questions', () => {
  const entries = FAQ_GROUPS.flatMap((g) => g.entries);
  assert.equal(entries.length, 36);
  assert.equal(new Set(entries.map((e) => e.id)).size, 36);
  for (let n = 1; n <= 30; n++) assert.ok(entries.some((e) => e.id === `faq-${String(n).padStart(2, '0')}`));
  assert.ok(entries.some((e) => e.id === 'xac-minh'));
  assert.ok(entries.every((e) => e.q.every(Boolean) && e.a.every(Boolean)));
});

test('FAQ search supports unaccented queries and combined words', () => {
  assert.ok(faqMatches('mat ma', 'Mất hộp hoặc mã sở hữu'));
  assert.ok(faqMatches('dong do', 'Hỏi về đồng đỏ và đồng thanh'));
  assert.ok(faqMatches('QR CODE', 'How to scan a QR code?'));
  assert.ok(faqMatches('  ', 'A question and answer'));
  assert.ok(!faqMatches('missing term', 'An unrelated answer'));
});
