import assert from 'node:assert/strict';
import test from 'node:test';
import { combineDemoGuides, parseDemoGuides, DEMO_GUIDE_AUTHOR } from '../src/lib/demo-guides';
const item = { slug: 'mot-ngay-o-lang', kind: 'travel', village: 'bat-trang', craft: 'gom', title: ['Một ngày', 'One day'], excerpt: ['Đi thăm làng', 'Visit the village'], body: ['## Chuẩn bị\nĐi ban ngày và hỏi trước người làm nghề về giờ mở cửa, đường đi và nơi khách được phép vào.', '## Prepare\nTravel by day and ask the craft workers about opening times, routes and spaces where visitors are welcome.'], tags: ['gốm','gốm'], sources: ['https://example.org/travel'] };
test('import format accepts bilingual editorial article and deduplicates tags', () => {
  const [g] = parseDemoGuides([item]);
  assert.equal(g.slug, item.slug); assert.deepEqual(g.title, item.title); assert.deepEqual(g.tags, ['gốm']);
  assert.equal(DEMO_GUIDE_AUTHOR.email.endsWith('@cham.test'), true);
});
test('reject incomplete translation and invalid slots', () => {
  for (const bad of [{ ...item, kind: 'community' }, { ...item, kind: 'toString' }, { ...item, craft: 'constructor' }, { ...item, title: ['Việt',''] }, { ...item, body: ['Nội dung',''] }, { ...item, village: 'Bát Tràng' }, { ...item, slug: '../../evil' }, { ...item, sources: [] }, { ...item, sources: ['javascript:alert(1)'] }, { ...item, body: ['Nguồn https://example.com', 'No link'] }]) assert.throws(() => parseDemoGuides([bad]));
});
test('reject duplicate article keys even across files', () => {
  assert.throws(() => combineDemoGuides([parseDemoGuides([item]),parseDemoGuides([item])]));
});
