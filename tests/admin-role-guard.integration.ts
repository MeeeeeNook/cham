/** No external DB or credentials. Fresh migrated disposable loopback fixture. */
import assert from 'node:assert/strict';
import { eq } from 'drizzle-orm';
import { db, dbUrl, members, users, workshops } from '../src/db';
import { eligiblePreview, realAdminWhere, setAdminRole } from '../src/lib/admin-role-db';
import { isRealAdmin } from '../src/lib/admin-role';
import { admins } from '../src/lib/notify';
import { checkSetupCode, setupOpen } from '../src/lib/setup';
const target=new URL(dbUrl()||'https://invalid.invalid');assert.equal(target.hostname,'127.0.0.1');assert.equal(target.pathname,'/cham_admin_roles_test');assert(!Object.keys(process.env).some(k=>/^CHAM.*_URL/.test(k)&&process.env[k]));
async function main(){
 process.env.SETUP_TOKEN='fixture-first-admin';delete process.env.ADMIN_CODES;
 const fixture=async(name:string,fields:Partial<typeof users.$inferInsert>={})=>(await db.insert(users).values({name,email:`${name}@example.invalid`,passwordHash:'local',...fields}).returning())[0];
 const ordinary=await fixture('ordinary'),demo=await fixture('demo',{demo:true}),legacyDemo=await fixture('legacy-demo',{demo:true,role:'admin'}),legacyGuest=await fixture('legacy-guest',{guest:true,role:'admin'}),lockedDemo=await fixture('locked-demo',{demo:true,locked:true,role:'admin'}),editorial=await fixture('locked-editorial',{email:'bien-tap-demo@cham.test',demo:true,guest:true,locked:true});
 const canonicalPreview=await fixture('canonical-preview',{email:'xemthu@cham.test',demo:true,guest:true}),alternative=await fixture('alternate-preview',{demo:true,guest:true}),realGuest=await fixture('non-demo-guest',{guest:true}),demoGuestAdmin=await fixture('demo-guest-admin',{demo:true,guest:true,role:'admin'});
 assert.equal((await db.select().from(users).where(realAdminWhere())).length,0);assert.equal(await checkSetupCode('fixture-first-admin'),true);assert(await setupOpen());
 const activeAdmin=await fixture('active-admin',{role:'admin'}),lockedAdmin=await fixture('locked-admin',{role:'admin',locked:true});
 assert.equal(await checkSetupCode('fixture-first-admin'),false);assert.equal(await setupOpen(),false);assert.deepEqual(await admins(),[activeAdmin.id]);
 assert(isRealAdmin(activeAdmin));for(const u of [ordinary,demo,legacyDemo,legacyGuest,lockedDemo,editorial,canonicalPreview,demoGuestAdmin,lockedAdmin])assert(!isRealAdmin(u));
 for(const u of [demo,canonicalPreview,legacyGuest,lockedDemo,editorial,lockedAdmin])await assert.rejects(setAdminRole(u.id,'admin'),/tài khoản thật/);
 assert.equal(await setAdminRole(ordinary.id,'admin'),ordinary.id);assert(isRealAdmin(await db.query.users.findFirst({where:eq(users.id,ordinary.id)})));
 assert.equal(await setAdminRole(ordinary.id,'user'),ordinary.id);assert(!isRealAdmin(await db.query.users.findFirst({where:eq(users.id,ordinary.id)})));
 // Demotion of bad legacy roles is intentionally allowed even if ineligible.
 await setAdminRole(legacyDemo.id,'user');await setAdminRole(legacyGuest.id,'user');await setAdminRole(lockedDemo.id,'user');
 for(const u of [legacyDemo,legacyGuest,lockedDemo]){assert.equal((await db.query.users.findFirst({where:eq(users.id,u.id)}))?.role,'user');await assert.rejects(setAdminRole(u.id,'admin'));}
 const shop=async(name:string,ownerId:string,demo:boolean)=>(await db.insert(workshops).values({name,slug:name,ownerId,craft:'gom',address:'QA fixture',province:'Hà Nội',phone:'',status:'approved',demo}).returning())[0];
 const realShop=await shop('real-shop',ordinary.id,false),oldDemoShop=await shop('older-demo',demo.id,true),preferredDemoShop=await shop('preferred-demo',demo.id,true);
 await db.insert(members).values([{workshopId:realShop.id,userId:canonicalPreview.id,role:'staff'},{workshopId:oldDemoShop.id,userId:alternative.id,role:'staff'},{workshopId:oldDemoShop.id,userId:editorial.id,role:'staff'},{workshopId:oldDemoShop.id,userId:demoGuestAdmin.id,role:'staff'},{workshopId:oldDemoShop.id,userId:realGuest.id,role:'staff'}]);
 // Canonical preview must not be selected if its only membership is real.
 assert.deepEqual(await eligiblePreview(),{id:alternative.id,slug:oldDemoShop.slug});
 await db.insert(members).values({workshopId:preferredDemoShop.id,userId:canonicalPreview.id,role:'staff'});
 assert.deepEqual(await eligiblePreview(),{id:canonicalPreview.id,slug:preferredDemoShop.slug});
 await db.update(users).set({locked:true}).where(eq(users.id,canonicalPreview.id));assert.deepEqual(await eligiblePreview(),{id:alternative.id,slug:oldDemoShop.slug});
 await db.update(users).set({locked:true}).where(eq(users.id,alternative.id));assert.equal(await eligiblePreview(),null);
 // Existing locked real admin should still block first-admin bootstrap.
 await db.update(users).set({locked:true}).where(eq(users.id,activeAdmin.id));assert.equal((await db.select().from(users).where(realAdminWhere())).length,0);assert.equal(await checkSetupCode('fixture-first-admin'),false);
 console.log('PASS real admin privilege, ordinary promotion/demotion, fake/locked role rejection, bootstrap excludes synthetic identities but preserves locked real admins; preview selects unlocked demo guest only in approved demo workshop, canonical preferred.');
}
main().then(()=>process.exit(0),e=>{console.error(e);process.exit(1)});
