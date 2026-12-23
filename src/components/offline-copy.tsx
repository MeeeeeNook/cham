'use client';
import { useState } from 'react';
import { useF } from './lang';
import { readEntries, saveEntry, CACHE_NAME, SHELL, WORKER, WORKER_SCOPE } from '../../public/ngoai-tuyen/store.mjs';
type PublicItem = NonNullable<ReturnType<typeof import('../../public/ngoai-tuyen/store.mjs').cleanItem>>;
async function shellReady(){
  if(!('serviceWorker' in navigator)||!('caches' in window)||!window.isSecureContext)throw new Error('Offline storage unsupported.');
  const registration=await navigator.serviceWorker.register(WORKER,{scope:WORKER_SCOPE,updateViaCache:'none'});
  const expected=new URL(WORKER_SCOPE,location.origin).href;
  if(registration.scope!==expected)throw new Error('Unexpected offline scope.');
  const end=Date.now()+12000;
  // ready() is not useful here: the worker intentionally does not control the passport page.
  while(Date.now()<end){
    if(registration.active?.state==='activated'&&await caches.match(new URL(SHELL,location.origin).href,{cacheName:CACHE_NAME}))return;
    await new Promise(resolve=>setTimeout(resolve,160));
  }
  throw new Error('Offline shell unavailable.');
}
export function OfflineCopy({ item }: { item: PublicItem }) {
  const { t, lang } = useF(), [busy,setBusy]=useState(false), [status,setStatus]=useState<'saved'|'error'|null>(null);
  const save=async()=>{
    setBusy(true);setStatus(null);
    try{
      // Prune expired entries when used. A successful save requires a ready static-only worker.
      readEntries(localStorage);
      await shellReady();
      saveEntry(localStorage,item);setStatus('saved');
    }catch{setStatus('error');}
    finally{setBusy(false);}
  };
  return <section aria-label={t('Bản sao ngoại tuyến','Offline copy')} className="stack s" style={{border:'1px solid var(--line)',borderRadius:10,padding:12,marginTop:15}}>
    <p className="small muted">{t('Lưu tên món, nghề và thông tin mô tả công khai trên thiết bị này. Không lưu mã hộ chiếu, người sở hữu hay trạng thái xác minh.', 'Save the item name, craft and public descriptive labels on this device. Passport numbers, owner information and verification status are never saved.')}</p>
    <div className="acts"><button type="button" className="btn alt sm" disabled={busy} onClick={save}>{busy?t('Đang chuẩn bị…','Preparing…'):t('Lưu bản sao ngoại tuyến','Save offline copy')}</button><a className="btn alt sm" href={`${SHELL}?lang=${lang}`}>{t('Mở bản sao đã lưu','Open saved copies')}</a></div>
    {status==='saved'&&<p role="status" className="msg ok">{t('Đã lưu. Mở bản sao đã lưu và đánh dấu trang đó để đọc khi mất mạng. Kết nối mạng và quét lại tem gốc để xác minh.', 'Saved. Open saved copies and bookmark that page for offline use. Reconnect and scan the original tag to verify.')}</p>}
    {status==='error'&&<p role="alert" className="msg err">{t('Chưa lưu được bản sao. Kiểm tra kết nối và cho phép trình duyệt lưu dữ liệu.', 'The copy was not saved. Check your connection and browser storage permissions.')}</p>}
  </section>;
}
