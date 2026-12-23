import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { test } from 'node:test';
import { SAMPLE_SHOPS } from '../src/lib/demo-expansion-data';

test('Expansion has unique workshop slugs and bilingual, illustrated designs', () => {
  assert.equal(SAMPLE_SHOPS.length, 5);
  assert.equal(new Set(SAMPLE_SHOPS.map(s => s.slug)).size, 5);
  assert.equal(new Set(SAMPLE_SHOPS.map(s => s.village)).size, 5);
  for (const [i, shop] of SAMPLE_SHOPS.entries()) {
    assert.equal(shop.products.length, 2);
    for (const [j, p] of shop.products.entries()) {
      for (const pair of [p.name, p.summary, p.story, p.pattern, p.materials, p.dimensions, p.usage, p.care]) {
        assert.ok(pair.every(s => s.trim().length > 0));
      }
      assert.equal(p.steps.length, 3);
      assert.ok(p.steps.every(step => step.flat().every(s => s.trim().length > 0)));
      const bytes = readFileSync(join(process.cwd(), 'public', 'mau', 'demo-expansion', 'product-' + i + '-' + j + '.jpg'));
      assert.equal(bytes.subarray(0, 3).toString('hex'), 'ffd8ff');
      assert.ok(bytes.length < 100_000);
    }
  }
});
