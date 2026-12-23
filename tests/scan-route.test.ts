import assert from 'node:assert/strict';
import test from 'node:test';
import { scanRoute } from '../src/lib/scan-route';

const site = 'https://cham.example.test';
const alternate = 'https://cham-alias.example.test';
const allowed = [site, alternate];
const code = 'ABCDE12345';
const proof = '1798070400.' + 'p'.repeat(22);
const token = 'A'.repeat(43);
const e = 'A'.repeat(32), m = 'B'.repeat(16);

test('accept direct codes and recognized current/canonical-origin links', () => {
  for (const text of [code, 'abcde12345', 'ABCDE-12345', '  abcde-12345  ', site+'/p/'+code, alternate+'/p/abcde-12345']) {
    assert.equal(scanRoute(text, allowed), '/p/'+code, text);
  }
  assert.equal(scanRoute(site+'/p/'+code+'?chu='+proof,allowed), '/p/'+code+'?chu='+proof);
  assert.equal(scanRoute(alternate+'/p/'+code+'?lang=en',allowed), '/p/'+code+'?lang=en');
  assert.equal(scanRoute(site+'/nhan-qua/'+token,allowed), '/nhan-qua/'+token);
  assert.equal(scanRoute(site+'/xuong/moi/'+token,allowed), '/xuong/moi/'+token);
  assert.equal(scanRoute(site+'/t?m='+m+'&e='+e,allowed), '/t?e='+e+'&m='+m);
  assert.equal(scanRoute('http://localhost:3000/p/'+code,['http://localhost:3000']), '/p/'+code);
});

test('foreign/malformed links are rejected; no arbitrary URL navigation', () => {
  for(const text of [
    'https://foreign.example.test/p/'+code,'https://foreign.example.test/t?e='+e+'&m='+m,
    'https://foreign.example.test/nhan-qua/'+token,'http://cham.example.test/p/'+code,
    'https://cham.example.test.evil.test/p/'+code,'https://cham.example.test@evil.test/p/'+code,
    'https://evil.test@cham.example.test/p/'+code, '//cham.example.test/p/'+code,
    'javascript:'+code, 'AB!CDE 12345','ABCDEFGHI-J','ABCDE--12345','ABCDE-1234',
    site+'/p/ABCDE-123456',site+'/p/'+code+'?next=https://elsewhere.test',
    site+'/p/'+code+'?chu=abc',site+'/p/'+code+'?chu='+proof+'&chu='+proof,
    site+'/p/'+code+'?lang=fr',site+'/p/'+code+'#other',site+'/p/%41BCDE12345',
    site+'/t?e='+e,site+'/t?m='+m,site+'/t?e=TEST&m='+m,site+'/t?e='+e+'&m=TEST',
    site+'/t?e='+e+'&e='+e+'&m='+m,site+'/t?e='+e+'&m='+m+'&target=abc',
    site+'/nhan-qua/short',site+'/xuong/moi/'+token+'?next=other',site+'/san-pham/anything',
    'https://cham.example.test\\p\\'+code, 'https://cham.example.test/\np/'+code,
    'ftp://cham.example.test/p/'+code
  ]) assert.equal(scanRoute(text,allowed),null,text);
  assert.equal(scanRoute('http://example.test/p/'+code,['http://example.test']),null);
});
