// Mint a local-only disposable demo batch and temporary owner session for print QA.
import assert from 'node:assert/strict';
import { db, dbUrl, products, workshops, sessions } from '@/db';
import { and, eq } from 'drizzle-orm';
import { issueBatch, planOf } from '@/lib/passport';
import { sha, token } from '@/lib/util';
import { writeFileSync } from 'node:fs';
async function main() {
  const url = new URL(dbUrl() || 'https://invalid.invalid');
  assert.ok(['127.0.0.1','localhost'].includes(url.hostname) && url.pathname === '/cham_collection_test', 'Disposable local database required');
  const file = process.env.LOCAL_FIXTURE;
  assert.ok(file, 'LOCAL_FIXTURE output path required');
  const rows = await db.select({ product: products.id, workshop: workshops.id, owner: workshops.ownerId }).from(products)
    .innerJoin(workshops,eq(products.workshopId,workshops.id)).where(and(eq(workshops.demo,true),eq(workshops.status,'approved'),eq(products.status,'active')));
  for (const r of rows) {
    if ((await planOf(r.workshop)).left < 25) continue;
    const b=await issueBatch({ workshopId:r.workshop, productId:r.product, quantity:25,madeOn:'2026-12-01',note:'Local print fixture',userId:r.owner });
    const session=token();
    await db.insert(sessions).values({id:sha(session),userId:r.owner,expiresAt:new Date(Date.now()+60*60*1000)});
    writeFileSync(file,JSON.stringify({batch:b.id,session}),{mode:0o600});
    return;
  }
  throw new Error('No demo workshop has available print fixture capacity');
}
main().then(()=>process.exit(0),e=>{console.error(e);process.exit(1)});
