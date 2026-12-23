'use client';
import { useState, useTransition } from 'react';
import { tryTap } from '@/actions/community';
import { Icon } from './icon';
import { useF } from './lang';
export function TryTap({ className = 'btn' }: { className?: string }) {
  const { t } = useF(), [busy, start] = useTransition(), [err, setErr] = useState('');
  return <><button type="button" className={className} style={{ justifySelf: 'start' }} disabled={busy} onClick={() => start(async () => { const r = await tryTap(new FormData()); if (r.error) setErr(r.error); else location.href = r.data!.path; })}><Icon n="light" s={19} />{busy ? t('Đang chạm…', 'Tapping…') : t('Chạm thử', 'Try a tap')}</button>{err && <p className="msg err">{err}</p>}</>;
}
