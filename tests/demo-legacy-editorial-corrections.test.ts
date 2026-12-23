import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, existsSync } from 'node:fs';
import { POSTS } from '../src/lib/demo-posts';
import { slugify } from '../src/lib/util';

test('second legacy correction list is exact, source-grounded and independent of v1',()=>{
  const list=JSON.parse(readFileSync('docs/demo-legacy-editorial-corrections.json','utf8'));
  const v1=JSON.parse(readFileSync('docs/demo-editorial-corrections.json','utf8'));
  assert.equal(list.length,7);
  assert.equal(new Set(list.map((c:{slug:string})=>c.slug)).size,7);
  for(const c of list){
    const p=POSTS.find(p=>!p.shop&&slugify(p.title[0])===c.slug);
    assert(p);
    assert.equal(c.scope,'legacy');
    assert.equal(c.before.title,c.after.title);assert.equal(c.before.titleEn,c.after.titleEn);assert.deepEqual(c.before.tags,c.after.tags);
    assert(!v1.some((x:{slug:string})=>x.slug===c.slug));
    assert.notEqual(c.before.body,c.after.body);assert.notEqual(c.before.bodyEn,c.after.bodyEn);
    assert.deepEqual(p.title,[c.after.title,c.after.titleEn]);
    assert.deepEqual(p.body,[c.after.body,c.after.bodyEn]);assert.deepEqual(p.excerpt,[c.after.excerpt,c.after.excerptEn]);
    assert.deepEqual(p.tags,c.after.tags);assert.equal(p.cover,c.cover);assert.equal(p.village??null,c.village);assert.equal(p.craft,c.craft);
    assert(existsSync('public/mau/'+p.cover));assert(c.sources.length>0);
  }
  const silk=list.find((x:{slug:string})=>x.slug.startsWith('lua-to-tam-'));
  assert(silk.after.body.includes('Không nên đốt vải'));assert(silk.after.bodyEn.includes('Do not burn fabric'));
  assert(list.find((x:{slug:string})=>x.slug.startsWith('mua-gom-')).after.body.includes('tem không chứng nhận an toàn thực phẩm'));
  assert(list.find((x:{slug:string})=>x.slug.startsWith('nua-ngay-o-ha-thai')).after.body.includes('Không trực tiếp xử lý sơn ta tươi'));
});
test('public directory and story copy distinguishes demo from verified real listings',()=>{
  const story=readFileSync('src/app/(khach)/kham-pha/page.tsx','utf8');
  const listing=readFileSync('src/app/(khach)/nha-ban/page.tsx','utf8');
  assert(!story.includes('Người thật, việc thật ở các xưởng'));
  assert(story.includes('bài minh họa được ghi nhãn')&&story.includes('clearly labelled illustrative posts'));
  assert(!listing.includes('Xưởng nào cũng được CHẠM gọi điện xác minh'));
  assert(listing.includes('không phải cơ sở đã được liên hệ xác minh')&&listing.includes('not businesses that have been contacted and verified'));
});
