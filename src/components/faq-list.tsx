'use client';

import { useEffect, useState } from 'react';
import { faqMatches } from '@/lib/faq';

type Group = { id: string; title: string; entries: { id: string; q: string; a: string }[] };
type Labels = { search: string; placeholder: string; clear: string; topics: string; all: string; noResults: string; count: string; countOne: string };

export function FaqList({ groups, labels }: { groups: Group[]; labels: Labels }) {
  const [query, setQuery] = useState('');
  const [topic, setTopic] = useState('');
  // Keep existing deep links to individual answers working, including after a search.
  useEffect(() => {
    const show = () => {
      if (!location.hash) return;
      let id: string;
      try { id = decodeURIComponent(location.hash.slice(1)); } catch { return; }
      if (groups.some((g) => g.entries.some((entry) => entry.id === id))) {
        setQuery('');
        setTopic('');
        requestAnimationFrame(() => {
          const detail = document.getElementById(id);
          if (detail instanceof HTMLDetailsElement) {
            detail.open = true;
            detail.scrollIntoView({ block: 'center' });
          }
        });
      }
    };
    show();
    addEventListener('hashchange', show);
    return () => removeEventListener('hashchange', show);
  }, [groups]);
  const filtered = groups.filter((g) => !topic || g.id === topic).map((g) => ({
    ...g, entries: g.entries.filter((entry) => faqMatches(query, `${entry.q} ${entry.a}`)),
  })).filter((g) => g.entries.length);
  const count = filtered.reduce((sum, g) => sum + g.entries.length, 0);
  return <div className="stack l" style={{ maxWidth: 760 }}>
    <div className="faq-controls stack s">
      <div className="field"><label htmlFor="faq-search" className="legend">{labels.search}</label>
        <div className="faq-search"><input id="faq-search" className="in" type="search" value={query} placeholder={labels.placeholder} onChange={(e) => setQuery(e.target.value)} />
          {query && <button type="button" className="btn alt sm" onClick={() => setQuery('')}>{labels.clear}</button>}
        </div>
      </div>
      <fieldset className="faq-topics faq-topic-buttons"><legend className="small muted">{labels.topics}</legend>
        {[{ id: '', title: labels.all }, ...groups].map(({ id, title }) => <button type="button" className={`btn sm ${topic === id ? '' : 'alt'}`} aria-pressed={topic === id} key={id} onClick={() => setTopic(id)}>{title}</button>)}
      </fieldset>
      <label htmlFor="faq-topic-select" className="field faq-topic-select"><span className="small muted">{labels.topics}</span>
        <select id="faq-topic-select" className="in" value={topic} onChange={(e) => setTopic(e.target.value)}>
          {[{ id: '', title: labels.all }, ...groups].map(({ id, title }) => <option value={id} key={id}>{title}</option>)}
        </select>
      </label>
      <p className="small muted" aria-live="polite" aria-atomic="true">{count === 1 ? labels.countOne : labels.count.replace('{n}', String(count))}</p>
    </div>
    {filtered.length ? filtered.map((g) => <section key={g.id} aria-labelledby={`faq-topic-${g.id}`}>
      <h2 id={`faq-topic-${g.id}`}>{g.title}</h2>
      <div className="faqs">{g.entries.map(({ id, q, a }) => <details key={id} id={id}><summary>{q}</summary><p>{a}</p></details>)}</div>
    </section>) : <div className="faq-no-results"><p>{labels.noResults}</p><button type="button" className="btn alt sm" onClick={() => { setQuery(''); setTopic(''); }}>{labels.all}</button></div>}
  </div>;
}
