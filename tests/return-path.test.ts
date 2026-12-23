import assert from 'node:assert/strict';
import test from 'node:test';
import { browseNext, safeNext } from '../src/lib/return-path';

test('guest can return to the passport and preserve lookup filters or anchors', () => {
  for (const href of ['/p/KJKUJ26H9V', '/p/KJKUJ26H9V#chu', '/san-pham?nghe=gom&tim=men%20lam', '/nhan-qua/abc123', '/xuong?ds=1']) {
    assert.equal(browseNext(href), href);
  }
  assert.equal(browseNext(undefined), '/');
});
test('guest does not loop back to sign-in for protected targets', () => {
  for (const href of ['/tu-do', '/yeu-thich', '/xuong/mo', '/quan-tri', '/dang-nhap', '/p/../../xuong/mo', '/api/unknown']) assert.equal(browseNext(href), '/');
  assert.equal(safeNext('/tu-do'), '/tu-do');
  assert.equal(safeNext('/xuong/mo'), '/xuong/mo');
});
test('return paths cannot turn into external redirects', () => {
  for (const href of ['https://evil.test/a', '//evil.test/a', '/\\evil.test/a', '/\tevil.test', '/\u0000evil.test', '/.//evil.test', '/%2e%2e//evil.test', '/%2fevil.test', '/%5cevil.test']) {
    assert.equal(safeNext(href), '/', href);
    assert.equal(browseNext(href), '/', href);
  }
  assert.equal(safeNext('/san-pham?q=//not-a-redirect.test'), '/san-pham?q=//not-a-redirect.test');
});
