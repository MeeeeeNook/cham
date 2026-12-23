import assert from 'node:assert/strict';
import { test } from 'node:test';
import { readFileSync, statSync } from 'node:fs';
import { parseDemoGuides } from '../src/lib/demo-guides';
import { assertHanoiTravelGuideRelease, HANOI_TRAVEL_GUIDE_LINKS, HANOI_TRAVEL_GUIDE_MARKER, HANOI_TRAVEL_LABELS } from '../src/lib/hanoi-travel-guide-release';

const guides=parseDemoGuides(JSON.parse(readFileSync('docs/demo-guides/hanoi-travel.json','utf8')));
test('Hanoi travel release exact links, bilingual editorial/AI disclosures and bounded covers',()=>{
  assertHanoiTravelGuideRelease(guides);
  assert.equal(HANOI_TRAVEL_GUIDE_MARKER,'demo_guides_20261224_hanoi_travel_v1');
  assert.deepEqual(guides.map(g=>[g.slug,g.village,g.craft]),Object.entries(HANOI_TRAVEL_GUIDE_LINKS).map(([slug,v])=>[slug,v.village,v.craft]));
  for(const g of guides){
    assert(g.body[0].startsWith(HANOI_TRAVEL_LABELS[0])&&g.body[1].startsWith(HANOI_TRAVEL_LABELS[1]));
    assert(g.body.every(b=>b.split(/\s+/).length>500));
    assert(g.sources.length>=3);
    const image='public/mau/demo-guides/'+g.slug+'.jpg',size=statSync(image).size,bytes=readFileSync(image);
    assert(size>1000&&size<=200000);
    assert.equal(bytes.readUInt16BE(0),0xffd8);assert.equal(bytes.readUInt16BE(bytes.length-2),0xffd9);
  }
  const old=['travel.json','consumer.json','consumer-extra.json','diy.json','south.json'].flatMap(f=>JSON.parse(readFileSync('docs/demo-guides/'+f,'utf8')));
  assert(guides.every(g=>!old.some(o=>o.slug===g.slug||o.title[0]===g.title[0]||o.title[1]===g.title[1])));
});
test('Hanoi release rejects incomplete, wrong link, misclassified or unlabeled input',()=>{
  assert.throws(()=>assertHanoiTravelGuideRelease(guides.slice(1)));
  assert.throws(()=>assertHanoiTravelGuideRelease([{...guides[0],village:'bat-trang'},...guides.slice(1)]));
  assert.throws(()=>assertHanoiTravelGuideRelease([guides[0],{...guides[1],craft:'kimloai'},guides[2]]));
  assert.throws(()=>assertHanoiTravelGuideRelease([{...guides[0],body:[guides[0].body[0].replace(HANOI_TRAVEL_LABELS[0],''),guides[0].body[1]]},...guides.slice(1)]));
});
