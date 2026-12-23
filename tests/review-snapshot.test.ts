import { test } from 'node:test';
import assert from 'node:assert/strict';
import { workshopSeen,productSeen,postSeen } from '../src/lib/review-snapshot';
type W=Parameters<typeof workshopSeen>[0];type P=Parameters<typeof productSeen>[0];type A=Parameters<typeof postSeen>[0];
test('workshop token depends on exact pending content, ordered arrays and status, not object insertion order',()=>{
 const a={id:'w',status:'approved',name:'old',pending:{name:'A',timeline:[{year:'1',vi:'v',en:'e'}]}} as unknown as W;
 const b={...a,pending:{timeline:[{en:'e',vi:'v',year:'1'}],name:'A'}};
 assert.equal(workshopSeen(a),workshopSeen(b));
 assert.notEqual(workshopSeen(a),workshopSeen({...a,pending:{name:'B'}}));
 assert.notEqual(workshopSeen(a),workshopSeen({...a,status:'suspended'}));
 assert.notEqual(workshopSeen(a),workshopSeen({...a,pending:null}));
});
test('product same-date content and gallery/order changes invalidate; post views do not',()=>{
 const p={id:'p',status:'pending',name:'A',updatedAt:new Date(0),steps:[]} as unknown as P;
 const imgs=[{imageId:'a',position:0},{imageId:'b',position:1}];
 assert.equal(productSeen(p,imgs),productSeen(p,[...imgs].reverse()));
 assert.notEqual(productSeen(p,imgs),productSeen(p,[{imageId:'b',position:0},{imageId:'a',position:1}]));
 assert.notEqual(productSeen(p,imgs),productSeen({...p,name:'B'},imgs));
 const a={id:'a',status:'pending',body:'A',updatedAt:new Date(0),views:1} as unknown as A;
 assert.equal(postSeen(a),postSeen({...a,views:50}));
 assert.notEqual(postSeen(a),postSeen({...a,body:'B'}));
 assert.notEqual(postSeen(a),postSeen({...a,status:'published'}));
});
