import assert from 'node:assert/strict';
import test from 'node:test';
import { translationService, targetOf, providerText, type TranslationText } from '../src/lib/public-translation';

const id = '12345678-1234-1234-1234-123456789abc';
const parentId = '87654321-1234-1234-1234-123456789abc';
const target = { kind: 'comment', id, parentId };
function fixture(initial: TranslationText | null = { body: 'Đẹp quá' }) {
  let current = initial, enabled = true, calls = 0, charges = 0, checks = 0;
  const run = translationService();
  const deps = {
    read: async () => current,
    enabled: () => enabled,
    check: async () => { checks++; },
    spend: async () => { charges++; },
    translate: async (source: TranslationText) => {
      calls++;
      return 'body' in source ? { body: 'Lovely' } : { question: 'What is it?', answer: 'A bowl' };
    },
  };
  return { run, deps, mutate: (text: TranslationText | null) => { current = text; }, off: () => { enabled = false; }, stats: () => ({ calls, charges, checks }) };
}
test('only validated record identifiers, never caller text', () => {
  assert.equal(targetOf({ ...target, id: 'bad' }), null);
  assert.equal(targetOf({ ...target, productId: id }), null);
  assert.deepEqual(targetOf({ ...target, body: 'secret', contact: 'private' }), target);
  assert.deepEqual(targetOf({ ...target, kind: 'inquiry', productId: id }), { ...target, kind: 'inquiry', productId: id });
});
test('provider payload redacts obvious contact strings and preserves short measurements', () => {
  assert.deepEqual(providerText({ question: 'Email me hello@example.org or 0912 345 678', answer: 'Vase 25 cm' }), { question: 'Email me [contact omitted] or [contact omitted]', answer: 'Vase 25 cm' });
});
test('fresh visibility check on every invocation, cache only public exact text', async () => {
  const f = fixture();
  assert.deepEqual(await f.run(target, f.deps), { ok: true, text: { body: 'Lovely' } });
  assert.deepEqual(await f.run(target, f.deps), { ok: true, text: { body: 'Lovely' } });
  assert.equal(f.stats().calls, 1);
  f.mutate({ body: 'New public text' });
  await f.run(target, f.deps);
  assert.equal(f.stats().calls, 2);
  f.mutate(null);
  assert.deepEqual(await f.run(target, f.deps), { ok: false, reason: 'unavailable' });
  assert.equal(f.stats().calls, 2);
});
test('unconfigured provider, non-public or long content never spends quota or sends data', async () => {
  const f = fixture(); f.off();
  assert.deepEqual(await f.run(target, f.deps), { ok: false, reason: 'off' });
  f.mutate(null);
  assert.deepEqual(await f.run(target, f.deps), { ok: false, reason: 'unavailable' });
  f.mutate({ body: 'a'.repeat(1501) });
  assert.deepEqual(await f.run(target, f.deps), { ok: false, reason: 'unavailable' });
  assert.deepEqual(f.stats(), { calls: 0, charges: 0, checks: 3 });
});
test('Q&A only receives public pair and revalidates after translation', async () => {
  const f = fixture({ question: 'Bát nào?', answer: 'Bát gốm' });
  const inquiry = { ...target, kind: 'inquiry' };
  assert.deepEqual(await f.run(inquiry, f.deps), { ok: true, text: { question: 'What is it?', answer: 'A bowl' } });
  f.mutate({ question: 'Edit', answer: 'Changed' });
  f.deps.translate = async () => { f.mutate(null); return { question: 'Edit', answer: 'Changed' }; };
  assert.deepEqual(await f.run(inquiry, f.deps), { ok: false, reason: 'changed' });
});
test('unexpected model keys are rejected', async () => {
  const f = fixture();
  f.deps.translate = async () => ({ body: 'English', unexpected: 'private' }) as never;
  assert.deepEqual(await f.run(target, f.deps), { ok: false, reason: 'busy' });
});
