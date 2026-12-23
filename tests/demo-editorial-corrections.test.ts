import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { parseDemoGuides } from '../src/lib/demo-guides';
import { parseCommunityPosts } from '../src/lib/demo-community';
import { POSTS } from '../src/lib/demo-posts';
import { slugify } from '../src/lib/util';

test('correction manifest aligns exactly with corrected sources, preserves titles/tags and covers',()=>{
 const list=JSON.parse(readFileSync('docs/demo-editorial-corrections.json','utf8'));
 assert.equal(list.length,7);
 assert.equal(new Set(list.map((c:{slug:string})=>c.slug)).size,7);
 const guides=['travel','consumer','consumer-extra','diy','south'].flatMap(f=>parseDemoGuides(JSON.parse(readFileSync(`docs/demo-guides/${f}.json`,'utf8'))));
 const community=parseCommunityPosts(JSON.parse(readFileSync('docs/demo-community/posts.json','utf8')));
 for(const c of list){
   assert.equal(c.before.title,c.after.title);assert.equal(c.before.titleEn,c.after.titleEn);assert.deepEqual(c.before.tags,c.after.tags);
   assert.notEqual(c.before.body,c.after.body);assert.notEqual(c.before.bodyEn,c.after.bodyEn);
   const actual=c.scope==='legacy'?POSTS.find(p=>slugify(p.title[0])===c.slug):guides.find(p=>p.slug===c.slug);
   const cm=community.find(p=>p.slug===c.slug);
   if(actual){assert.deepEqual(actual.title,[c.after.title,c.after.titleEn]);assert.deepEqual(actual.body,[c.after.body,c.after.bodyEn]);assert.deepEqual(actual.excerpt,[c.after.excerpt,c.after.excerptEn]);}
   else {assert(cm);assert.deepEqual([cm.bodyVi,cm.bodyEn],[c.after.body,c.after.bodyEn]);assert(cm.bodyVi.startsWith('[Bài biên tập minh họa của CHẠM]'));assert(cm.bodyEn.startsWith('[Illustrative CHẠM editorial post]'));}
 }
 const proof=list.find((x:{scope:string})=>x.scope==='legacy');
 assert(proof.after.body.includes('không tự xác lập quyền sở hữu pháp lý'));
 assert(proof.after.bodyEn.includes('not proof of legal title'));
});
test('unverified national demo reference replaced with independently verified sources only',()=>{
 const guide=parseDemoGuides(JSON.parse(readFileSync('docs/demo-guides/diy.json','utf8'))).find(x=>x.slug==='gap-danh-trang-tu-giay-do')!;
 assert(!guide.sources.some(x=>x.includes('dt.gov.vn/data')));
 assert(guide.sources.some(x=>x.includes('baotanglichsu.vn')));
 assert(guide.sources.some(x=>x.includes('getty.edu')));
 const vs=JSON.parse(readFileSync('docs/villages/verified-regional-villages.json','utf8'));
 for(const slug of ['dinh-yen','ma-chau']){
  const v=vs.find((x:{slug:string})=>x.slug===slug);
  assert(v && !v.sources.some((s:string)=>s.includes('dt.gov.vn/data')));
  assert(v.sources.length>=3);
 }
});
