import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { COMMUNITY_SLUGS, parseCommunityPosts } from '../src/lib/demo-community';
const data = () => JSON.parse(readFileSync('docs/demo-community/posts.json','utf8'));
test('exact six bilingual clearly labeled original editorial posts; five starters and one long guide', () => {
  const records = parseCommunityPosts(data());
  assert.deepEqual(records.map(x=>x.slug).sort(),[...COMMUNITY_SLUGS].sort());
  assert.equal(records.filter(x=>x.kind==='community').length,5);
  assert.equal(records.filter(x=>x.kind==='guide').length,1);
  assert(records.every(x=>x.bodyVi.startsWith('[Bài biên tập minh họa của CHẠM]') && x.bodyEn.startsWith('[Illustrative CHẠM editorial post]')));
});
test('community import rejects path traversal, duplicate or additional posts, wrong kind and unlabeled content', () => {
  const mutate = (key:string,value:unknown,index=0) => { const d=data(); d[index][key]=value; return d; };
  assert.throws(()=>parseCommunityPosts(mutate('slug','../../owner')),/slug/);
  assert.throws(()=>parseCommunityPosts(mutate('slug',COMMUNITY_SLUGS[1])),/slug/);
  assert.throws(()=>parseCommunityPosts([...data(),data()[0]]),/exactly six/);
  assert.throws(()=>parseCommunityPosts(data().slice(1)),/exactly six/);
  assert.throws(()=>parseCommunityPosts(mutate('kind','guide')),/kind/);
  assert.throws(()=>parseCommunityPosts(mutate('bodyVi','unlabeled body '.repeat(70))),/disclaimer/);
  assert.throws(()=>parseCommunityPosts(mutate('bodyEn','[Illustrative CHẠM editorial post]\n\n'+'word '.repeat(300))),/word count/);
  assert.throws(()=>parseCommunityPosts(mutate('bodyEn','[Illustrative CHẠM editorial post]\n\n'+'word '.repeat(300),5)),/word count/);
  assert.throws(()=>parseCommunityPosts(mutate('bodyVi',data()[0].bodyVi+' https://example.invalid')),/field/);
  assert.throws(()=>parseCommunityPosts(mutate('titleEn',data()[1].titleEn)),/Duplicate/);
});
