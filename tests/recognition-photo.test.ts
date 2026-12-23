import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { recognitionPhoto } from '../src/lib/recognition-photo';
const data=(b:Buffer)=>'data:image/jpeg;base64,'+b.toString('base64');
const image=readFileSync('public/mau/demo-guides/dinh-yen-mot-ngay-xem-det-chieu.jpg');
test('optional recognition photo is absent unless consent provided; accepts real 900px JPEG',()=>{
  assert.equal(recognitionPhoto(null),null);assert.deepEqual(recognitionPhoto(data(image)),image);
});
test('recognition photo rejects bad MIME, malformed/base64, marker-only JPEG, oversized payload and dimensions',()=>{
  assert.throws(()=>recognitionPhoto('data:image/png;base64,'+image.toString('base64')));
  assert.throws(()=>recognitionPhoto('data:image/jpeg;base64,AAAA='));assert.throws(()=>recognitionPhoto(data(Buffer.from([0xff,0xd8,0xff,0xd9]))));
  assert.throws(()=>recognitionPhoto('data:image/jpeg;base64,'+'A'.repeat(900000)));assert.throws(()=>recognitionPhoto({}));
  const oversized=Buffer.from(image);let sof=-1;
  for(let i=2;i<oversized.length-10;i++)if(oversized[i]===0xff&&[0xc0,0xc1,0xc2].includes(oversized[i+1])){sof=i;break;}
  assert(sof>=0);oversized.writeUInt16BE(901,sof+5);assert.throws(()=>recognitionPhoto(data(oversized)));
  const truncated=Buffer.concat([image.subarray(0,sof+10),Buffer.from([0xff,0xd9])]);assert.throws(()=>recognitionPhoto(data(truncated)));
});
