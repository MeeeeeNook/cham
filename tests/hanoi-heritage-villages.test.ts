import assert from 'node:assert/strict';
import { test } from 'node:test';
import { readFileSync } from 'node:fs';
import { allowHanoiHeritageVillages, HANOI_HERITAGE_MARKER, isHanoiHeritageVillageSlug, parseHanoiHeritageVillages } from '../src/lib/hanoi-heritage-data';
import { VISIT } from '../src/lib/visit';
const parsed = JSON.parse(readFileSync('docs/villages/verified-hanoi-heritage-villages.json','utf8'));
test('two sourced Hanoi village profiles have exact current locality and honest craft classification', () => {
  const rows = parseHanoiHeritageVillages(parsed);
  assert.deepEqual(rows.map(r=>[r.slug,r.name,r.ward,r.craft]),[
    ['kieu-ky','Kiêu Kỵ','Thôn Kiêu Kỵ, xã Gia Lâm','khac'],
    ['dao-thuc','Đào Thục','Thôn Đào Thục, xã Thư Lâm','go']
  ]);
  assert(rows.every(r=>r.province==='Hà Nội' && r.sources.length>=3 && r.summary[0]!==r.summary[1] && r.about[0]!==r.about[1]));
  assert(rows[0].about.every(t=>t.includes('826/QĐ-BVHTTDL')));
  assert(rows[1].about.every(t=>t.includes('473/QĐ-BVHTTDL')));
  assert.equal(HANOI_HERITAGE_MARKER,'villages_hanoi_heritage_20261224_v1');
  assert(rows.every(r=>isHanoiHeritageVillageSlug(r.slug)&&!Object.hasOwn(VISIT,r.slug)));
  assert(!isHanoiHeritageVillageSlug('phu-vinh'));
});
test('release rejects misclassified/duplicate/partial records, invented map fields and bad source URL', () => {
  assert.throws(()=>parseHanoiHeritageVillages([parsed[0]]));
  assert.throws(()=>parseHanoiHeritageVillages([parsed[0],parsed[0]]));
  assert.throws(()=>parseHanoiHeritageVillages([{...parsed[0],craft:'kimloai'},parsed[1]]));
  assert.throws(()=>parseHanoiHeritageVillages([parsed[0],{...parsed[1],ward:'Xã Thụy Lâm'}]));
  assert.throws(()=>parseHanoiHeritageVillages([{...parsed[0],coordinates:[21,105]},parsed[1]]));
  assert.throws(()=>parseHanoiHeritageVillages([{...parsed[0],sources:['https://dsvh.gov.vn','http://example.invalid']},parsed[1]]));
});
test('new source-only village release respects regional disable and preview opt-in',()=>{
  assert(allowHanoiHeritageVillages({}));
  assert(!allowHanoiHeritageVillages({SEED_REGIONAL_VILLAGES:'0'}));
  assert(!allowHanoiHeritageVillages({VERCEL_ENV:'preview'}));
  assert(allowHanoiHeritageVillages({VERCEL_ENV:'preview',SEED_REGIONAL_VILLAGES:'1'}));
});
