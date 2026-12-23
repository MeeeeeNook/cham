'use client';
import { useState } from 'react';
/** Bốn màn hình thật của một xưởng, bấm để đổi. */
export function Tour({ items }: { items: { k: string; img: string; tab: string; text: string; href?: string; link?: string }[] }) {
  const [i, set] = useState(0), x = items[i];
  return <div className="tour"><div className="tabsv" role="tablist">{items.map((y, n) => <button key={y.k} type="button" role="tab" aria-selected={n === i} onClick={() => set(n)}><b>{y.tab}</b><span>{y.text}</span></button>)}</div><figure className="frame"><div className="brow"><i /><i /><i /><span>{x.href ? `cham-beta-steel.vercel.app${x.href}` : 'cham-beta-steel.vercel.app/xuong'}</span></div><img src={x.img} width={1440} height={900} alt={x.tab} />{x.href && <a className="btn sm" href={x.href}>{x.link}</a>}</figure></div>;
}
