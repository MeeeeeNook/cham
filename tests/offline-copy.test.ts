import test from 'node:test';
import assert from 'node:assert/strict';
import { offlinePublicItem } from '../src/lib/offline-copy';
import type { Snapshot } from '../src/db/schema';
import { MAX_AGE_MS, MAX_COPIES, OFFLINE_KEY, publicLabel, cleanEntries, cleanItem, saveEntry, readEntries, removeEntry, clearEntries } from '../public/ngoai-tuyen/store.mjs';
const label = {vi:'Bình gốm',en:'Ceramic vase'}, craft={vi:'Gốm sứ',en:'Ceramics'};
const item = {title:label,craft,materials:{vi:'Đất sét',en:'Clay'},technique:{vi:'Chuốt tay',en:'Wheel-thrown'}};
const storage = () => {const m=new Map<string,string>();return {getItem:(k:string)=>m.get(k)??null,setItem:(k:string,v:string)=>m.set(k,v),removeItem:(k:string)=>m.delete(k),clear:()=>m.clear(),key:(i:number)=>[...m.keys()][i]??null,get length(){return m.size;}} as Storage;};
test('only static public item labels survive server and local projections',()=>{
  const source={name:label.vi,nameEn:label.en,craft:'gom',materials:item.materials.vi,materialsEn:item.materials.en,technique:item.technique.vi,techniqueEn:item.technique.en,story:'owner private@cham.test',images:['secret-image'],code:'AA123-BB456',ownerName:'Private name',claimCode:'SECRET',status:'active',workshop:{name:'Secret'}} as unknown as Snapshot['product'];
  assert.deepEqual(offlinePublicItem(source),item);
  assert.deepEqual(offlinePublicItem(source,true),{title:item.title,craft:item.craft,materials:item.materials,technique:item.technique,illustrative:true});
  assert.deepEqual(cleanItem({...item,illustrative:'yes'}),item);
  const injected={...item,owner:'Owner name',ownerEmail:'private@cham.test',claimCode:'S3CR3T',sourceUrl:'/p/ABC123XYZ9',verified:true,passportId:'private'};
  assert.deepEqual(cleanItem(injected),item);
  assert.equal(cleanItem({...item,title:{vi:'user@example.com',en:'https://example.org'}}),null);
  for(const x of ['https://evil.test','private@email.com','090 123 4567','AA123-BB456','A1B2C3D4E5','<script>bad</script>','1234567890'])assert.equal(publicLabel(x),'');
});
test('dedup, cap, expiry and private-key removal affect only the offline store',()=>{
 const s=storage(),now=Date.now(); s.setItem('other-app-key','never touch');
 saveEntry(s,item,now-1);saveEntry(s,item,now);assert.equal(readEntries(s,now).length,1);assert.equal(readEntries(s,now)[0]?.savedAt,now);
 for(let i=0;i<25;i++)saveEntry(s,{...item,title:{vi:'Bình '+i,en:'Vase '+i}},now+i+1);
 assert.equal(readEntries(s,now+30).length,MAX_COPIES);
 const list=readEntries(s,now+30),first=list[0];removeEntry(s,first.item,now+30);assert.equal(readEntries(s,now+30).length,MAX_COPIES-1);
 assert.deepEqual(cleanEntries([{savedAt:now-MAX_AGE_MS,item},{savedAt:now+1,item}],now),[]);
 assert.equal(readEntries(s,now+MAX_AGE_MS+100).length,0);assert.equal(s.getItem(OFFLINE_KEY),null);
 saveEntry(s,item,now);clearEntries(s);assert.equal(s.getItem(OFFLINE_KEY),null);assert.equal(s.getItem('other-app-key'),'never touch');
});
