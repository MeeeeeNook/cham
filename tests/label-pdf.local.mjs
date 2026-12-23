// Run after the local label browser E2E with SHOTS set. Requires Poppler and sharp.
// Rasterize the PDF itself at 150dpi, decode all 25 printed QR codes, and verify A4 capacity.
import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { mkdtempSync, readdirSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import sharp from 'sharp';
import jsQR from 'jsqr';
const root=process.env.SHOTS;
assert(root,'Set SHOTS to the local synthetic label PDF folder');
const base=new URL(process.env.BASE??'http://127.0.0.1:3129');
assert(['localhost','127.0.0.1'].includes(base.hostname));
const temp=mkdtempSync(join(tmpdir(),'cham-print-check-'));
try {
 for(const [mode,n,rows,row,gap,pageCount] of [['standard',4,4,66,3,2],['small',5,5,51,2,1],['hang',3,3,86,3,3]]){
  const pdf=join(root,mode+'.pdf');
  const info=execFileSync('pdfinfo',[pdf],{encoding:'utf8'});
  assert.match(info,new RegExp('Pages:\\s+'+pageCount+'\\b'));assert.match(info,/Page size:.*\(A4\)/);
  const words=execFileSync('pdftotext',['-layout',pdf,'-'],{encoding:'utf8'});
  for(const phrase of ['MINH HỌA','Enter this code to register it','Scan to see who made it'])assert.equal(words.split(phrase).length-1,25);
  execFileSync('pdftoppm',['-r','150','-png',pdf,join(temp,mode)]);
  const files=readdirSync(temp).filter(x=>x.startsWith(mode+'-')&&x.endsWith('.png'));
  let decoded=0;const codes=new Set();
  for(const fn of files){
   const file=join(temp,fn),m=await sharp(file).metadata(),px=m.width/210,width=(190-(n-1)*gap)/n;
   for(let y=0;y<rows;y++)for(let x=0;x<n;x++){
    const left=Math.round((10+x*(width+gap))*px),top=Math.round((10+y*(row+gap))*px),w=Math.floor(width*px),h=Math.floor(row*px);
    const raw=await sharp(file).extract({left,top,width:w,height:h}).ensureAlpha().raw().toBuffer({resolveWithObject:true});
    const qr=jsQR(new Uint8ClampedArray(raw.data),raw.info.width,raw.info.height);
    if(qr?.data.startsWith(base.origin+'/p/')){decoded++;codes.add(qr.data);}
   }
  }
  assert.equal(decoded,25);assert.equal(codes.size,25);
  console.log(mode,':',pageCount,'A4 pages; all 25 printed QR codes decoded, all 25 demo and claim labels present');
 }
} finally { rmSync(temp,{recursive:true,force:true}); }
