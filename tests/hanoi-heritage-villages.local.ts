// Local disposable integration only (migrated empty cham_hanoi_villages_qa).
// node --require ./scripts/no-server-only.cjs --import tsx tests/hanoi-heritage-villages.local.ts
import assert from 'node:assert/strict';
import { eq, inArray, sql } from 'drizzle-orm';
import { db, dbUrl, settings, villages, workshops, products, users, images } from '../src/db';
import { seedHanoiHeritageVillages } from '../src/lib/hanoi-heritage-villages';
import { HANOI_HERITAGE_MARKER } from '../src/lib/hanoi-heritage-data';
const selected = new URL(dbUrl() || '');
assert(['127.0.0.1','localhost','[::1]'].includes(selected.hostname) && selected.pathname==='/cham_hanoi_villages_qa','Disposable loopback DB only');
const slugs=['kieu-ky','dao-thuc'];
const rows=()=>db.select().from(villages).where(inArray(villages.slug,slugs));
const marker=()=>db.select().from(settings).where(eq(settings.key,HANOI_HERITAGE_MARKER));
async function main() {
  assert.equal((await rows()).length,0);assert.equal((await marker()).length,0);
  process.env.SEED_REGIONAL_VILLAGES='0';assert.equal(await seedHanoiHeritageVillages(),0);delete process.env.SEED_REGIONAL_VILLAGES;
  process.env.VERCEL_ENV='preview';assert.equal(await seedHanoiHeritageVillages(),0);delete process.env.VERCEL_ENV;
  assert.equal((await marker()).length,0);assert.equal((await rows()).length,0);
  // Force a DB-level error, not merely a parse error. Both data and the release
  // marker must roll back together, even after its INSERT succeeds.
  await db.execute(sql.raw(`create function cham.qa_hanoi_abort() returns trigger language plpgsql as $$begin if NEW.slug='dao-thuc' then raise exception 'QA hanoi rollback'; end if; return NEW; end$$;`));
  await db.execute(sql.raw('create trigger qa_hanoi_abort before insert on cham.villages for each row execute function cham.qa_hanoi_abort()'));
  try { await assert.rejects(seedHanoiHeritageVillages(), (e:unknown) => { for(let q:unknown=e;q instanceof Error;q=q.cause) if(q.message.includes('QA hanoi rollback')) return true; return false; }); }
  finally { await db.execute(sql.raw('drop trigger qa_hanoi_abort on cham.villages'));await db.execute(sql.raw('drop function cham.qa_hanoi_abort()')); }
  assert.equal((await marker()).length,0);assert.equal((await rows()).length,0);
  const [existing]=await db.insert(villages).values({slug:'kieu-ky',name:'Existing owner-edited record',province:'Hà Nội',craft:'khac',about:'Preserve me',aboutEn:'Preserve me'}).returning();
  assert.equal(await seedHanoiHeritageVillages(),1);assert.equal((await marker()).length,1);
  assert.deepEqual((await db.select().from(villages).where(eq(villages.id,existing.id)))[0],existing);
  const added=(await rows()).find(v=>v.slug==='dao-thuc')!;assert(added.about.includes('xã Thư Lâm')&&added.aboutEn.includes('Thư Lâm'));assert.equal(added.craft,'go');
  assert.equal(await seedHanoiHeritageVillages(),0);
  await db.delete(villages).where(eq(villages.id,added.id));
  assert.equal(await seedHanoiHeritageVillages(),0);assert.equal((await rows()).length,1);
  assert.equal((await db.select().from(workshops)).length,0);
  assert.equal((await db.select().from(products)).length,0);
  assert.equal((await db.select().from(users)).length,0);
  assert.equal((await db.select().from(images)).length,0);
  console.log('PASS atomic rollback, owner record preservation, one-time marker, no resurrection and no fictional sellers/photos');
}
main().then(()=>process.exit(0),e=>{console.error(e);process.exit(1)});
