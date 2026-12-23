import assert from 'node:assert/strict';
import { test } from 'node:test';
import { readFileSync } from 'node:fs';
import { articleIndexable, indexingMetadata, REVIEWED_EDITORIAL_SLUGS, workshopIndexable } from '../src/lib/demo-seo';
import { DEMO_GUIDE_AUTHOR } from '../src/lib/demo-guides';
const editorial={...DEMO_GUIDE_AUTHOR,role:'user',locked:true,demo:true,guest:true};
const ordinary={email:'qa@example.invalid',name:'Demo is only a title',role:'user',locked:false,demo:false,guest:false};
const sample={slug:'qa-post',demo:false,workshopId:null,author:ordinary} as const;
test('canonical 27 reviewed articles explicitly remain indexable despite editorial demo flag',()=>{
 const files=['demo-guides/travel.json','demo-guides/consumer.json','demo-guides/consumer-extra.json','demo-guides/diy.json','demo-guides/south.json','demo-guides/hanoi-travel.json','demo-community/posts.json'];
 const listed=files.flatMap(f=>(JSON.parse(readFileSync(new URL('../docs/'+f,import.meta.url),'utf8')) as {slug:string}[]).map(x=>x.slug));
 assert.equal(new Set(REVIEWED_EDITORIAL_SLUGS).size,27);
 assert.deepEqual([...REVIEWED_EDITORIAL_SLUGS].sort(),listed.sort());
 for(const slug of REVIEWED_EDITORIAL_SLUGS){
  const article={...sample,slug,demo:true,author:editorial};
  assert(articleIndexable(article));assert.deepEqual(indexingMetadata(articleIndexable(article)),{});
  // A matching slug is not enough. Identity must be the locked editorial.
  assert(!articleIndexable({...article,author:{...editorial,email:'other@example.invalid'}}));
  assert(!articleIndexable({...article,author:{...editorial,locked:false}}));
  assert(!articleIndexable({...article,author:{...editorial,role:'admin'}}));
  assert(!articleIndexable({...article,workshopId:'real-shop',workshop:{demo:false}}));
 }
});
test('demo identity / workshop flags exclude regardless of title, ordinary content stays indexable',()=>{
 assert(articleIndexable(sample));assert(articleIndexable({...sample,slug:REVIEWED_EDITORIAL_SLUGS[0]}));
 assert(articleIndexable({...sample,author:null})); // independent factual legacy
 assert(articleIndexable({...sample,workshopId:'real',workshop:{demo:false}}));
 for(const p of [{...sample,demo:true},{...sample,author:{...ordinary,demo:true}},{...sample,author:{...ordinary,guest:true}},{...sample,workshopId:'demo',workshop:{demo:true}}, {...sample,demo:true,author:editorial}]){
  assert(!articleIndexable(p));assert.deepEqual(indexingMetadata(articleIndexable(p)),{robots:{index:false,follow:true}});
 }
 assert(!workshopIndexable({demo:true}));assert(workshopIndexable({demo:false}));
});
