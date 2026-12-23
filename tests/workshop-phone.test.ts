import assert from 'node:assert/strict';
import { test } from 'node:test';
import { canLeaveDemoPhoneBlank, readWorkshopPhone } from '../src/lib/workshop-phone';
const approvedDemo = {demo:true,status:'approved'};
test('Only an approved demo workshop and demo owner may leave phone blank', () => {
  const yes = { demo:true,isOwner:true };
  assert.equal(canLeaveDemoPhoneBlank(approvedDemo,yes), true);
  for (const status of ['pending','rejected','suspended']) assert.equal(canLeaveDemoPhoneBlank({...approvedDemo,status},yes),false);
  assert.equal(canLeaveDemoPhoneBlank({...approvedDemo,demo:false},yes),false);
  assert.equal(canLeaveDemoPhoneBlank(approvedDemo,{...yes,demo:false}),false);
  assert.equal(canLeaveDemoPhoneBlank(approvedDemo,{...yes,isOwner:false}),false);
  const fd = new FormData();fd.set('phone','   ');
  assert.equal(readWorkshopPhone(fd,true),'');
  assert.throws(()=>readWorkshopPhone(fd,false));
  fd.set('phone','not a phone');assert.throws(()=>readWorkshopPhone(fd,true));
  fd.set('phone','+84 900 000 000');assert.equal(readWorkshopPhone(fd,true),'0900000000');assert.equal(readWorkshopPhone(fd,false),'0900000000');
});
