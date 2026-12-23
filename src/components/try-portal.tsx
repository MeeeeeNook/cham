'use client';
import { useState, useTransition } from 'react';
import { tryPortal } from '@/actions/account';
import { useF } from './lang';
export function TryPortal({ className = 'btn alt', children }: { className?: string; children?: React.ReactNode }) {
  const { t } = useF(), [busy, start] = useTransition(), [err, setErr] = useState('');
  return <><button type="button" className={className} disabled={busy} onClick={() => start(async () => { const r = await tryPortal(new FormData()); if (r?.error) setErr(r.error); })}>{busy ? t('Đang mở…', 'Opening…') : children ?? t('Xem thử khu quản lý', 'Try the portal')}</button>{err && <p className="msg err">{err}</p>}</>;
}
