import { test } from 'node:test';
import assert from 'node:assert/strict';
import { allowDemoAddition } from '../src/lib/demo-seed-policy';
test('automatic demo additions require explicit opt-in during previews',()=>{
 for(const flag of ['SEED_DEMO_EXPANSION','SEED_DEMO_GUIDES','SEED_DEMO_COMMUNITY','SEED_DEMO_EDITORIAL_CORRECTIONS','SEED_DEMO_LEGACY_EDITORIAL_CORRECTIONS'] as const){
  assert.equal(allowDemoAddition({VERCEL_ENV:'preview'},flag),false);
  assert.equal(allowDemoAddition({VERCEL_ENV:'preview',[flag]:'0'},flag),false);
  assert.equal(allowDemoAddition({VERCEL_ENV:'preview',[flag]:'1'},flag),true);
  assert.equal(allowDemoAddition({VERCEL_ENV:'preview',[flag]:'yes'},flag),false);
  assert.equal(allowDemoAddition({VERCEL_ENV:'production'},flag),true);
  assert.equal(allowDemoAddition({VERCEL_ENV:'production',[flag]:'0'},flag),false);
  assert.equal(allowDemoAddition({},flag),true);
 }
});
