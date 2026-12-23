// Only run against a dedicated, freshly migrated loopback test database.
// DATABASE_URL=postgres://.../cham_inquiry_test node --require ./scripts/no-server-only.cjs --import tsx tests/inquiry.integration.mjs
import assert from 'node:assert/strict';
import { randomUUID } from 'node:crypto';
const raw = process.env.DATABASE_URL ?? '';
const url = new URL(raw);
assert.ok(['127.0.0.1','localhost'].includes(url.hostname) && url.pathname === '/cham_inquiry_test', 'A dedicated loopback test database is required.');
assert.ok(!Object.keys(process.env).some(k => /^CHAM.*_URL/.test(k) && process.env[k]), 'No override database URL allowed.');
const { db, users, workshops, members, products, inquiries, notifications } = await import('../src/db/index.ts');
const { sendInquiry } = await import('../src/lib/inquiry.ts');
const { count } = await import('drizzle-orm');
const tally = async () => [(await db.select({ n: count() }).from(inquiries))[0].n, (await db.select({ n: count() }).from(notifications))[0].n];
assert.deepEqual(await tally(), [0,0]);
const [seller1,seller2,buyer,admin] = await db.insert(users).values([
  { name:'Seller 01 (local QA)', email:'seller1@example.invalid', passwordHash:'local-test-only' },
  { name:'Seller 02 (local QA)', email:'seller2@example.invalid', passwordHash:'local-test-only' },
  { name:'Buyer (local QA)', email:'buyer@example.invalid', passwordHash:'local-test-only' },
  { name:'Admin (local QA)', email:'admin@example.invalid', passwordHash:'local-test-only',role:'admin' },
]).returning();
const [w1,w2,w3] = await db.insert(workshops).values([
  { name:'Workshop 01', slug:'local-01', ownerId:seller1.id, craft:'gom', province:'Hà Nội', address:'Local only', phone:'',status:'approved',demo:true },
  { name:'Workshop 02', slug:'local-02', ownerId:seller2.id, craft:'gom', province:'Hà Nội', address:'Local only', phone:'',status:'approved' },
  { name:'Workshop 03', slug:'local-03', ownerId:seller2.id, craft:'gom', province:'Hà Nội', address:'Local only', phone:'',status:'pending' },
]).returning();
await db.insert(members).values([{ workshopId:w1.id,userId:seller1.id,role:'owner'},{workshopId:w2.id,userId:seller2.id,role:'owner'}]);
const [active,foreign,draft,pending,paused,crossInactive] = await db.insert(products).values([
  { name:'Local product',slug:'local-piece',workshopId:w1.id,craft:'gom',status:'active' },
  { name:'Other shop',slug:'foreign-piece',workshopId:w2.id,craft:'gom',status:'active' },
  { name:'Draft',slug:'draft-piece',workshopId:w1.id,craft:'gom',status:'draft' },
  { name:'Pending',slug:'pending-piece',workshopId:w1.id,craft:'gom',status:'pending' },
  { name:'Archived',slug:'archived-piece',workshopId:w1.id,craft:'gom',status:'archived' },
  { name:'Inactive workshop',slug:'inact-shop',workshopId:w3.id,craft:'gom',status:'active' },
]).returning();
function fd(w,p,contact='customer@example.invalid') {
  const f=new FormData();f.set('workshop',w);f.set('kind','question');f.set('name','Buyer');f.set('contact',contact);f.set('message','Is it a decorative piece?');
  if(p!==undefined) f.set('product',p);
  return f;
}
for (const sender of [null,buyer]) {
  const before=await tally();
  for (const [w,p] of [[w1.id,foreign.id],[w1.id,randomUUID()],[w1.id,'bad-uuid'],[w1.id,''],[w1.id,draft.id],[w1.id,pending.id],[w1.id,paused.id],[w3.id,crossInactive.id]]) {
    await assert.rejects(sendInquiry(fd(w,p),sender));
    assert.deepEqual(await tally(),before,'no inquiry or notification on bad target');
  }
  const duplicates=fd(w1.id,active.id);duplicates.append('product',foreign.id);
  await assert.rejects(sendInquiry(duplicates,sender));
  assert.deepEqual(await tally(),before);
}
await sendInquiry(fd(w1.id,active.id),null);
await sendInquiry(fd(w1.id,active.id,''),buyer);
await sendInquiry(fd(w2.id,undefined),buyer);
assert.deepEqual(await tally(),[3,5]);
const notices=await db.select().from(notifications), rows=await db.select().from(inquiries);
assert.equal(rows[0].productId,active.id);
assert.equal(rows[0].userId,null);
assert.equal(rows[1].contact,buyer.email);
assert.equal(rows[1].userId,buyer.id);
assert.equal(rows[2].productId,null);
assert.equal(notices.filter(x=>x.userId===seller1.id&&x.href==='/xuong/local-01/khach-hoi').length,2);
assert.equal(notices.filter(x=>x.userId===seller2.id&&x.href==='/xuong/local-02/khach-hoi').length,1);
assert.equal(notices.filter(x=>x.userId===admin.id&&x.href==='/xuong/local-01/khach-hoi').length,2);
console.log('PASS: 18 rejected target attempts produced no inquiries/notices; anonymous and signed-in active product + signed-in shop-level request delivered only to scoped recipients.');
process.exit(0);
