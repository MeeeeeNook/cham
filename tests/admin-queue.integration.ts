/** Disposable local database only: migrated empty fixture, no external services. */
import assert from 'node:assert/strict';
import { count } from 'drizzle-orm';
import { db, dbUrl, users, workshops, products, posts, subscriptions, reports, comments } from '@/db';
import { loadAdminQueue, loadAdminReports, reportFilter, reportHref } from '@/lib/admin-queue';

async function main() {
  const url = new URL(dbUrl() || 'https://invalid.invalid');
  assert(['localhost','127.0.0.1'].includes(url.hostname) && url.pathname === '/cham_admin_queue_test', 'Disposable local admin queue database required');
  const [existing] = await db.select({ n: count() }).from(reports);
  assert.equal(existing.n, 0, 'Fixture requires a migrated empty database');
  const [admin, owner] = await db.insert(users).values([
    { name: 'Quản trị QA cục bộ', email: 'admin-queue@example.invalid', passwordHash: 'unused', role: 'admin' },
    { name: 'Chủ xưởng QA', email: 'owner-queue@example.invalid', passwordHash: 'unused' },
  ]).returning();
  assert.equal(admin.role, 'admin');
  const stamp = (i: number) => new Date(Date.UTC(2020,0,1,0,0,i));
  const addShop = (slug: string, status: 'pending' | 'approved', pending?: Record<string, unknown>) => ({
    slug, name: slug, ownerId: owner.id, status, pending, craft: 'gom', province: 'Hà Nội', address: 'Fixture', phone: '', createdAt: stamp(100),
  });
  await db.insert(workshops).values(Array.from({length:8},(_,i) => addShop('qa-pending-'+i,'pending')));
  const edits = await db.insert(workshops).values(Array.from({length:5},(_,i) => addShop('qa-edit-'+i,'approved',{about:'Edited '+i}))).returning();
  const shop = edits[0]!;
  const pp = await db.insert(products).values(Array.from({length:15},(_,i) => ({
    workshopId:shop.id,slug:'qa-product-'+i,name:'qa-product-'+i,craft:'gom',status:'pending' as const,
    // same timestamp includes ties; oldest fallback explicitly exercised as no submittedAt.
    submittedAt:i===0?null:stamp(Math.floor(i/2)), updatedAt:stamp(Math.floor(i/2)),
  }))).returning();
  await db.insert(products).values({workshopId:shop.id,name:'draft excluded',craft:'gom',status:'draft',updatedAt:stamp(0)});
  const bp=await db.insert(posts).values(Array.from({length:7},(_,i) => ({
    authorId:owner.id,kind:'guide' as const,slug:'qa-pending-post-'+i,title:'qa-pending-post-'+i,status:'pending' as const,updatedAt:stamp(200+i),
  }))).returning();
  await db.insert(subscriptions).values(Array.from({length:4},(_,i) => ({workshopId:shop.id,plan:'starter' as const,amount:1000,ref:'qa-plan-'+i,status:'pending' as const,createdAt:stamp(300+i)})));
  // New open rows outnumber the old 60-row cap; closed rows interleave by submitted date.
  const open=await db.insert(reports).values(Array.from({length:67},(_,i)=>({
    reason:'fake',detail:'qa-open-'+i,status:'open' as const,createdAt:stamp(1000+Math.floor(i/2)),
  }))).returning();
  const closed=await db.insert(reports).values(Array.from({length:35},(_,i)=>({
    reason:'other',detail:'qa-closed-'+i,status:'closed' as const,createdAt:stamp(1000+i),resolution:'fixture closed',
  }))).returning();
  await db.insert(comments).values(Array.from({length:9},(_,i)=>({postId:bp[0]!.id,userId:owner.id,body:'flagged '+i,flags:1,createdAt:stamp(400+i)})));
  await db.insert(comments).values([{postId:bp[0]!.id,userId:owner.id,body:'hidden excluded',flags:1,hidden:true},{postId:bp[0]!.id,userId:owner.id,body:'not flagged',flags:0}]);
  const q=await loadAdminQueue();
  assert.deepEqual(Object.fromEntries(q.categories.map(c=>[c.key,c.count])),{shops:8,edits:5,products:15,posts:7,plans:4,reports:67,comments:9});
  assert.equal(q.timed.length,12);assert.equal(q.timedTotal,110);
  const expectedProducts=pp.sort((a,b)=>+(a.submittedAt??a.updatedAt)-+(b.submittedAt??b.updatedAt)||a.id.localeCompare(b.id)).slice(0,12).map(p=>'products:'+p.id);
  assert.deepEqual(q.timed.map(j=>j.key),expectedProducts,'All 12 global oldest jobs can be from one category');
  assert.equal(q.undated.length,3);assert(q.undated.every(j=>j.at===null),'No invented timestamp');
  assert.equal(q.categories.find(c=>c.key==='edits')?.href,'/quan-tri/co-so?loc=sua');
  assert.equal(q.categories.find(c=>c.key==='reports')?.href,'/quan-tri/bao-cao');
  const ordered=(rows:(typeof open),reverse=false)=>rows.slice().sort((a,b)=>(+a.createdAt-+b.createdAt||a.id.localeCompare(b.id))*(reverse?-1:1)).map(r=>r.id);
  const readAll=async(filter:'open'|'closed'|'all', pages:number)=>{
    const all:string[]=[];for(let i=1;i<=pages;i++){const data=await loadAdminReports(filter,String(i));assert.equal(data.pages,pages);assert.equal(data.page,i);assert.deepEqual(data.counts,{open:67,closed:35,all:102});all.push(...data.rows.map(r=>r.id));}
    assert.equal(new Set(all).size,all.length,'No duplicate rows across pages');return all;
  };
  assert.deepEqual(await readAll('open',3),ordered(open));
  assert.deepEqual(await readAll('closed',2),ordered(closed,true));
  assert.deepEqual(await readAll('all',4),ordered([...open,...closed],true));
  assert.equal((await loadAdminReports('open','999999')).page,3);
  assert.equal((await loadAdminReports('closed','NaN')).page,1);
  assert.equal(reportFilter('tat-ca'),'all');assert.equal(reportFilter('bad'),'open');
  assert.equal(reportHref('closed',2),'/quan-tri/bao-cao?loc=xong&trang=2');assert.equal(reportHref('open'),'/quan-tri/bao-cao');
  console.log('PASS full seven category counts; 12 oldest from one category; undated edits separate; 67 open +35 closed across stable pages and all filters, no skipped/duplicated IDs');
}
main().then(()=>process.exit(0),e=>{console.error(e);process.exit(1)});
