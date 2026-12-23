import assert from 'node:assert/strict';
import { test } from 'node:test';
import { createUploadQueue, uploadsBlocked } from '../src/lib/upload-queue';
test('uploads are form scoped and block synchronously through concurrent tasks', () => {
  const a = createUploadQueue(), b = createUploadQueue(), states: unknown[] = [];
  const unsub = a.subscribe(() => states.push(a.snapshot()));
  const x = a.begin(), y = a.begin();
  assert.deepEqual(a.snapshot(), {pending:2, failed:0}); assert(uploadsBlocked(a.snapshot())); assert(!uploadsBlocked(b.snapshot()));
  x.succeed(); x.succeed(); assert.equal(a.snapshot().pending,1);
  y.succeed(); assert(!uploadsBlocked(a.snapshot())); assert.equal(states.length,4);
  unsub(); a.begin().discard(); assert.equal(states.length,4);
});
test('failed upload stays blocking until retried or deliberately discarded', () => {
  const q=createUploadQueue(), a=q.begin(), b=q.begin();
  a.fail(); assert.deepEqual(q.snapshot(),{pending:1,failed:1}); assert(uploadsBlocked(q.snapshot()));
  b.succeed(); assert.deepEqual(q.snapshot(),{pending:0,failed:1}); assert(uploadsBlocked(q.snapshot()));
  assert(a.retry()); assert.deepEqual(q.snapshot(),{pending:1,failed:0}); assert(!a.retry());
  a.fail(); a.discard(); a.discard(); a.succeed(); assert(!uploadsBlocked(q.snapshot())); assert(!a.retry());
});
test('unmounted field can discard active/failed tasks without leaking guard', () => {
  const q=createUploadQueue(), a=q.begin(), b=q.begin(); b.fail(); a.discard(); b.discard();
  a.fail(); b.succeed(); assert.deepEqual(q.snapshot(),{pending:0,failed:0});
});
