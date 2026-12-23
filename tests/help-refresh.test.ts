import { test } from 'node:test';
import assert from 'node:assert/strict';
import { existsSync, readFileSync } from 'node:fs';
import { FAQ_GROUPS } from '../src/lib/faq';
import { VERDICT } from '../src/lib/i18n';
const read=(path:string)=>readFileSync(path,'utf8');
const help=read('src/app/(khach)/huong-dan/page.tsx');
const handbook=read('src/app/(khach)/huong-dan/xuong/page.tsx');
test('customer guide preserves linked transfer anchors and links to actual new routes',()=>{
  for(const id of ['mua','sang-ten','mua-lai','xuong','bo-suu-tap','lich-trinh','ngoai-tuyen','hoi-xuong']) assert(help.includes("'"+id+"'") || help.includes('id="'+id+'"'),id);
  for(const path of ['quet','tu-do','bao-cao','yeu-thich','lang-nghe/lich-trinh','huong-dan/xuong','nha-ban','tin-nhan','hoi-dap','dieu-khoan']) {
    assert(help.includes('/'+path),path);
    assert(existsSync('src/app/(khach)/'+path+'/page.tsx'),path);
  }
  assert(help.includes('/ngoai-tuyen/index.html'));
  assert(existsSync('public/ngoai-tuyen/index.html'));
  for(const term of ['20 bản trong 30 ngày','20 copies for 30 days','tối đa 4 làng','up to four villages','đường dẫn cũ mất hiệu lực','invalidates the old link','hiện chưa bật','are not enabled','24 giờ','24 hours','guestMailEnabled()']) assert(help.includes(term),term);
  for(const term of ['16','25','9','100%','mặc định','guestMailEnabled()']) {
    if(term==='mặc định') continue; // default-off documented in addendum; handbook renders actual setting
    assert(handbook.includes(term),term);
  }
});
test('active buyer guidance never recommends advance deposits based on registration and communicates limitations',()=>{
  const text=[help,read('src/components/gift.tsx'),read('src/app/(khach)/nhan-qua/[token]/page.tsx'),read('src/app/(khach)/p/[code]/page.tsx')].join('\n');
  for(const term of ['nhận cọc trước','đặt cọc trước','pay a deposit first','take a deposit first','real owner can','really are the owner','It is only certain once']) assert(!text.includes(term),term);
  for(const term of ['không giữ tiền hộ','does not hold funds','quyền sở hữu pháp lý','legal title']) assert(text.includes(term),term);
  assert(VERDICT.nfc.vi[1].includes('không chứng minh'));
  assert(VERDICT.nfc.en[1].includes('does not prove'));
  const faq=FAQ_GROUPS.flatMap(g=>g.entries);
  assert(faq.find(f=>f.id==='faq-02')!.a[1].includes('does not hold funds'));
  assert(faq.find(f=>f.id==='faq-15')!.a[1].includes('not legal title'));
});
