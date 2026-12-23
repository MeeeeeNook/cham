'use client';
import { useEffect, useRef, useState, useTransition } from 'react';
import { useF } from '@/components/lang';
import { guestMailAction } from '@/actions/guest-mail';
type Mode = 'confirm' | 'read' | 'stop';
export function GuestMailAccess() {
  const { t } = useF();
  const [link, setLink] = useState<{ mode: Mode; token: string }>();
  const [ready, setReady] = useState(false);
  const [busy, start] = useTransition();
  const [result, setResult] = useState<{ ok: boolean; reply?: string; mode: Mode }>();
  const revision = useRef(0);
  const initialized = useRef(false);
  useEffect(() => {
    const readLink = () => {
      // Email clients may reuse this tab for another reply link. Never retain a
      // previous private answer when the capability changes, even if invalid.
      revision.current++;
      initialized.current = true;
      const match = /^#(confirm|read|stop)=([\w-]{43})$/.exec(window.location.hash);
      setResult(undefined);
      setLink(match ? { mode: match[1] as Mode, token: match[2] } : undefined);
      if (window.location.hash) window.history.replaceState(null, '', window.location.pathname);
      setReady(true);
    };
    // Strict Mode can re-run this setup after replaceState removed the hash.
    if (!initialized.current || window.location.hash) readLink();
    window.addEventListener('hashchange', readLink);
    return () => { revision.current++; window.removeEventListener('hashchange', readLink); };
  }, []);
  function go(mode: Mode) {
    if (!link || busy) return;
    const current = revision.current;
    start(async () => {
      let next;
      try { next = { ...await guestMailAction(mode, link.token), mode }; }
      catch { next = { ok: false, mode }; }
      if (revision.current === current) setResult(next);
    });
  }
  return <section className="stack">
    <h1>{t('Thông báo trả lời từ CHẠM', 'Your CHẠM reply notification')}</h1>
    {!ready ? <p>{t('Đang kiểm tra đường dẫn…', 'Checking the link…')}</p> : !link ? <p>{t('Đường dẫn không hợp lệ. Mở lại từ email.', 'Invalid link. Open it again from your email.')}</p> : <>
      {!result && <p>{link.mode === 'confirm' ? t('Bấm xác nhận để nhận đúng một email khi xưởng trả lời.', 'Confirm to receive one email when the workshop replies.') : link.mode === 'stop' ? t('Bấm hủy để ngừng nhận email và tắt quyền xem qua đường dẫn riêng.', 'Cancel to stop emails and disable private reply links.') : t('Bấm xem để mở riêng câu trả lời. Không chuyển tiếp đường dẫn này.', 'View your private reply. Do not forward this link.')}</p>}
      {result && <div role="status">{!result.ok ? t('Đường dẫn không còn hiệu lực hoặc thao tác chưa thành công. Thử lại từ email.', 'This link has expired or the request failed. Try again from the email.') : result.mode === 'confirm' ? t('Đã xác nhận email.', 'Email confirmed.') : result.mode === 'stop' ? t('Đã hủy thông báo và quyền xem đường dẫn.', 'Notifications and link access disabled.') : <div style={{ whiteSpace: 'pre-wrap', overflowWrap: 'anywhere' }}>{result.reply}</div>}</div>}
      {!result && <button className="btn" disabled={busy} onClick={() => go(link.mode)}>{link.mode === 'confirm' ? t('Xác nhận email', 'Confirm email') : link.mode === 'stop' ? t('Hủy thông báo', 'Cancel notifications') : t('Xem trả lời', 'View reply')}</button>}
      {link.mode === 'read' && result?.mode !== 'stop' && <button className="btn alt" disabled={busy} onClick={() => go('stop')}>{t('Tắt quyền xem và thông báo', 'Disable link access and notifications')}</button>}
    </>}
  </section>;
}
