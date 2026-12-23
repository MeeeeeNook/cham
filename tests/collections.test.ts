import test from 'node:test';
import assert from 'node:assert/strict';
import { collectionName, collectionPath, collectionSharePath, isCollectionShareToken, MAX_COLLECTION_ITEMS, MAX_COLLECTIONS } from '../src/lib/collections';
import { token } from '../src/lib/util';
test('collection names are trimmed, bounded, normalized and do not accept blank or control characters', () => {
  assert.equal(collectionName('  Quà   gốm  '), 'Quà gốm');
  assert.equal(collectionName('Đồ gốm'), 'Đồ gốm');
  for (const x of [null, 1, '', '   ', 'a'.repeat(81), 'abc\u0000def']) assert.equal(collectionName(x),null);
  assert.equal(collectionName('x'.repeat(80))?.length,80);
  assert.equal(MAX_COLLECTIONS,40);assert.equal(MAX_COLLECTION_ITEMS,100);
});
test('share tokens are opaque 256-bit base64url and routes separate owner and public', () => {
  const tokens=Array.from({length:128},()=>token());assert.equal(new Set(tokens).size,128);
  assert(tokens.every(isCollectionShareToken));
  for(const x of ['','abc','../admin','a'.repeat(42),'a'.repeat(44),'a'.repeat(42)+'/'])assert(!isCollectionShareToken(x));
  assert.equal(collectionPath('test'),'/yeu-thich/bo-suu-tap/test');
  assert.equal(collectionSharePath(tokens[0]),'/suu-tap/'+tokens[0]);
});
