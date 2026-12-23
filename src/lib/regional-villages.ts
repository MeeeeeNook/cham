import 'server-only';
import { readFile } from 'node:fs/promises';
import { join } from 'node:path';
import { db, villages } from '@/db';
import { isCraft, PROVINCES } from './format';
const pair = (x: unknown): x is [string,string] => Array.isArray(x) && x.length===2 && x.every(s=>typeof s==='string'&&s.trim().length>0);
type Entry = { slug:string; name:string; province:string;ward:string;craft:string;summary:[string,string];about:[string,string];sources:string[] };
export async function seedRegionalVillages() {
 const raw: unknown = JSON.parse(await readFile(join(process.cwd(),'docs','villages','verified-regional-villages.json'),'utf8'));
 if(!Array.isArray(raw)||raw.length!==10)throw new Error('Danh sách vùng mới phải có 10 làng.');
 const rows=raw as Entry[], slugs=new Set<string>();
 for(const e of rows){
  if(!e||!/^[-a-z0-9]+$/.test(e.slug)||slugs.has(e.slug)||!e.name||!e.ward||!PROVINCES.includes(e.province as typeof PROVINCES[number])||!isCraft(e.craft)||!pair(e.summary)||!pair(e.about)||!Array.isArray(e.sources)||e.sources.length<2||!e.sources.every(s=>typeof s==='string'&&s.startsWith('https://'))) throw new Error('Hồ sơ vùng mới không hợp lệ.');
  slugs.add(e.slug);
 }
 return db.transaction(async tx=>{
  const existing=await tx.select({slug:villages.slug,name:villages.name,province:villages.province}).from(villages);
  const todo=rows.filter(e=>!existing.some(v=>v.slug===e.slug||(v.name===e.name&&v.province===e.province)));
  if(!todo.length)return 0;
  return (await tx.insert(villages).values(todo.map(e=>({slug:e.slug,name:e.name,province:e.province,craft:e.craft,about:e.summary[0]+'\n\n'+e.about[0]+'\n\nĐịa bàn: '+e.ward+'.',aboutEn:e.summary[1]+'\n\n'+e.about[1]+'\n\nArea (Vietnamese locality name): '+e.ward+'.'}))).onConflictDoNothing({target:villages.slug}).returning({id:villages.id})).length;
 });
}
