import assert from 'node:assert/strict';
import { test } from 'node:test';
import { daysAgo } from '../src/lib/stats';

const at = (s: string) => new Date(s).getTime();
test('daysAgo starts at Vietnam midnight and counts today as one of the days', () => {
  // 06:30 sáng 24/12 ở Việt Nam vẫn là 23/12 theo UTC.
  const now = at('2026-12-23T23:30:00Z');
  assert.equal(daysAgo(1, now).toISOString(), '2026-12-23T17:00:00.000Z');
  assert.equal(daysAgo(30, now).toISOString(), '2026-11-24T17:00:00.000Z');
  assert.equal(daysAgo(30, at('2026-12-24T16:59:59Z')).toISOString(), '2026-11-24T17:00:00.000Z');
  assert.equal(daysAgo(30, at('2026-12-24T17:00:00Z')).toISOString(), '2026-11-25T17:00:00.000Z');
});
test('previous period ends exactly where the current one starts', () => {
  const now = at('2026-12-24T03:00:00Z');
  assert.equal((daysAgo(30, now).getTime() - daysAgo(60, now).getTime()) / 864e5, 30);
});
