'use client';
import { useState, useTransition } from 'react';
import { translatePublic } from '@/actions/public-translation';
import type { TranslationTarget, TranslationText } from '@/lib/public-translation';
import { useF } from './lang';

export function PublicTranslation({ target }: { target: TranslationTarget }) {
  const { en } = useF(), [busy, start] = useTransition();
  const [text, setText] = useState<TranslationText | null>(null), [show, setShow] = useState(false), [error, setError] = useState('');
  if (!en) return null;
  function go() {
    if (text) { setShow(!show); return; }
    setError('');
    start(async () => {
      try {
        const r = await translatePublic(target);
        if (r.ok) { setText(r.text); setShow(true); }
        else setError(r.reason === 'off' ? 'Translation is not switched on yet.' :
          r.reason === 'unavailable' || r.reason === 'changed' ? 'This public text is no longer available for translation.' : 'Translation is busy. Please try again later.');
      } catch { setError('Translation is busy. Please try again later.'); }
    });
  }
  return <div className="stack s" lang="en" style={{ marginTop: 6 }}>
    <button type="button" className="link small ghostb" style={{ alignSelf: 'start' }} onClick={go} disabled={busy} aria-expanded={show}>{busy ? 'Translating…' : text ? show ? 'Hide translation' : 'Show translation' : 'Translate to English'}</button>
    {!text && !busy && <p className="small muted">Sends this public text to CHẠM’s configured AI service. The original stays visible.</p>}
    <div aria-live="polite">
      {error && <p role="status" className="small muted">{error}</p>}
      {show && text && <div className="card stack s"><p className="small muted">AI translation · may be imperfect</p>{'body' in text ? <p className="pre">{text.body}</p> : <><p className="pre"><b>Question: </b>{text.question}</p><p className="pre"><b>Answer: </b>{text.answer}</p></>}</div>}
    </div>
  </div>;
}
