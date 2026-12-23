import { test } from 'node:test';
import assert from 'node:assert/strict';
import { canHoldAdmin, isRealAdmin, publicAuthorName } from '../src/lib/admin-role';
const real={role:'admin',demo:false,guest:false,locked:false};
test('only an active real admin has privileges; an ordinary real account is eligible to be promoted',()=>{
  assert(isRealAdmin(real));assert(canHoldAdmin(real));assert(!isRealAdmin({...real,role:'user'}));const ordinary={...real,role:'user'};assert(canHoldAdmin(ordinary));
  for(const f of ['demo','guest','locked'] as const){assert(!isRealAdmin({...real,[f]:true}),f);assert(!canHoldAdmin({...real,[f]:true}),f);}
  assert(!isRealAdmin(null));assert(!canHoldAdmin(undefined));
});

test('staff byline requires a real active admin and preserves named editorial/ordinary authors',()=>{
  const staff={...real,name:'QA staff'};
  assert.equal(publicAuthorName(staff),'CHẠM');
  assert.equal(publicAuthorName(null),'CHẠM');
  for(const flag of ['demo','guest','locked'] as const)assert.equal(publicAuthorName({...staff,[flag]:true}),'QA staff');
  assert.equal(publicAuthorName({...real,role:'user',name:'CHẠM (Demo)',demo:true,guest:true,locked:true}),'CHẠM (Demo)');
  assert.equal(publicAuthorName({...real,role:'user',name:'Người viết'}),'Người viết');
});
