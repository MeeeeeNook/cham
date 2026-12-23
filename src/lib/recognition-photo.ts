/** Recognition retention accepts only the same bounded, resized JPEG sent to recognition. */
const PREFIX = 'data:image/jpeg;base64,';
const MAX_DATA_URL = 900_000;
export function recognitionPhoto(raw: unknown): Buffer | null {
  if (raw === null) return null;
  const fail=()=>{throw new Error('Invalid recognition photo');};
  if (typeof raw!=='string' || raw.length>MAX_DATA_URL || !/^data:image\/jpeg;base64,[A-Za-z0-9+/]+={0,2}$/.test(raw)) return fail();
  const encoded=raw.slice(PREFIX.length), b=Buffer.from(encoded,'base64');
  if(b.toString('base64')!==encoded || b.length<16 || b[0]!==0xff || b[1]!==0xd8 || b[b.length-2]!==0xff || b[b.length-1]!==0xd9) return fail();
  let i=2, frame=false;
  while(i<b.length-2 && b[i]===0xff){
    while(i<b.length && b[i]===0xff)i++;
    if(i>=b.length-2)return fail();
    const marker=b[i++];
    if(i+2>b.length-2)return fail();
    const len=b.readUInt16BE(i);if(len<2 || i+len>b.length-2)return fail();
    if([0xc0,0xc1,0xc2].includes(marker)){
      if(frame || len<11 || b[i+2]!==8)return fail();
      const h=b.readUInt16BE(i+3),w=b.readUInt16BE(i+5),components=b[i+7];
      if(w<1||h<1||w>900||h>900||![1,3].includes(components)||len!==8+3*components)return fail();
      frame=true;
    }
    if(marker===0xda){
      if(!frame||len<6||i+len>=b.length-2)return fail();
      return b;
    }
    i+=len;
  }
  return fail();
}
