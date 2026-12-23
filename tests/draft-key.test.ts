import assert from 'node:assert/strict';
import test from 'node:test';
import { readFileSync } from 'node:fs';
import { draftKeyFor } from '../src/lib/draft-key';

const a = { id: '11111111-1111-4111-8111-111111111111', guest: false };
const b = { id: '22222222-2222-4222-8222-222222222222', guest: false };
const editor = 'bai-cong-dong-moi';

test('local fixture: account/profile switch sees only its own private draft, legacy key inactive', () => {
  // Same browser storage, independent accounts, sign out and reauthenticate.
  const storage = new Map([['cham_nhap:bai-moi', 'legacy shared private text']]);
  const keyA = draftKeyFor(a, editor)!;
  const keyB = draftKeyFor(b, editor)!;
  assert.match(keyA, /^v2:[0-9a-f]{64}:bai-cong-dong-moi$/);
  assert.notEqual(keyA, keyB);
  assert(!keyA.includes(a.id));
  storage.set('cham_nhap:' + keyA, 'private A');
  assert.equal(draftKeyFor(null, editor), undefined);
  assert.equal(storage.get('cham_nhap:' + keyB), undefined);
  storage.set('cham_nhap:' + keyB, 'private B');
  assert.equal(storage.get('cham_nhap:' + draftKeyFor(a, editor)), 'private A');
  assert.equal(storage.get('cham_nhap:' + draftKeyFor(b, editor)), 'private B');
  assert.equal(storage.get('cham_nhap:bai-moi'), 'legacy shared private text'); // never migrate/delete
  storage.delete('cham_nhap:' + keyA);
  assert.equal(storage.get('cham_nhap:' + keyB), 'private B');
});
test('preview guest and anonymous account never receive draft persistence', () => {
  assert.equal(draftKeyFor(null, editor), undefined);
  assert.equal(draftKeyFor({ ...a, guest: true }, editor), undefined);
  assert.equal(draftKeyFor({ id: '', guest: false }, editor), undefined);
  assert.equal(draftKeyFor(a, ''), undefined);
  for (const resource of ['bai-cham-moi','bai-xuong-demo-moi','mon-demo','xuong-demo']) {
    assert.notEqual(draftKeyFor(a, resource), draftKeyFor(b, resource));
    assert.notEqual(draftKeyFor(a, resource), draftKeyFor(a, editor));
  }
});
test('all article editor entry points supply server-account-scoped keys; no shared fallback', () => {
  const paths = [
    'src/app/(khach)/viet/moi/page.tsx', 'src/app/(khach)/viet/[id]/page.tsx',
    'src/app/quan-tri/noi-dung/moi/page.tsx', 'src/app/quan-tri/noi-dung/[id]/page.tsx',
    'src/app/xuong/[slug]/bai-viet/moi/page.tsx', 'src/app/xuong/[slug]/bai-viet/[id]/page.tsx',
  ];
  for(const path of paths) {
    const source=readFileSync(path,'utf8');
    assert(source.includes('draftKeyFor(') && /<PostEditor key=\{[^\n]*draftKey=\{/.test(source),path);
  }
  assert(readFileSync('src/components/post-editor.tsx','utf8').includes('keep={draftKey}'));
  assert(readFileSync('src/components/product-form.tsx','utf8').includes('draftKeyFor(user,'));
  assert(readFileSync('src/app/xuong/[slug]/ho-so/page.tsx','utf8').includes('draftKey={isOwner ? draftKeyFor(user,'));
  assert(readFileSync('src/components/workshop-form.tsx','utf8').includes('keep={locked ? undefined : draftKey}'));
});
