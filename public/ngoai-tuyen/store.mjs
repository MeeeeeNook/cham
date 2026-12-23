/** One local-only schema for the React button and standalone offline library.
 * Never write HTML, source URL, account/owner/artist/workshop fields, passport code, QR/proof,
 * serial, date of issue, image IDs, status, history, raw narrative or contact details.
 * @typedef {{vi:string,en:string}} Pair
 * @typedef {{title:Pair,craft:Pair,materials?:Pair,technique?:Pair,illustrative?:boolean}} PublicItem
 * @typedef {{savedAt:number,item:PublicItem}} Entry
 */
export const OFFLINE_KEY = 'cham.offline.public-copies.v1';
export const CACHE_NAME = 'cham-offline-shell-v2';
export const SHELL = '/ngoai-tuyen/index.html';
export const WORKER_SCOPE = '/ngoai-tuyen/';
export const WORKER = WORKER_SCOPE + 'sw.js';
export const MAX_COPIES = 20;
export const MAX_AGE_MS = 30 * 24 * 60 * 60 * 1000;

/** Deliberately conservative: plain public product labels only, no links, contact strings,
 * tokens, long numeric identifiers, markup or control characters.
 * @param {unknown} input
 * @param {number} max
 * @returns {string}
 */
export function publicLabel(input, max = 120) {
  if (typeof input !== 'string') return '';
  const value = input.normalize('NFC').trim().replace(/\s+/g, ' ');
  if (!value || value.length > max || /[<>@\u0000-\u001f\u007f]|https?:|www\.|(?:\+?\d[ .()-]*){7,}|\b[A-Z\d]{5}-[A-Z\d]{5}\b|\b(?=[A-Z\d]*\d)[A-Z\d]{6,}\b/i.test(value)) return '';
  if (!/^[\p{L}\p{M}\p{N}\s.,;:'’\-–()&+/°%×]+$/u.test(value)) return '';
  return value;
}
/** @param {unknown} source @param {number} max @returns {Pair|null} */
function pair(source, max) {
  if (!source || typeof source !== 'object') return null;
  const row = /** @type {Record<string, unknown>} */ (source);
  const vi = publicLabel(row.vi, max), en = publicLabel(row.en, max);
  if (!vi && !en) return null;
  return {vi:vi || en,en:en || vi};
}
/** Whitelist keys, rebuild object, drop any foreign properties.
 * @param {unknown} value
 * @returns {PublicItem|null}
 */
export function cleanItem(value) {
  if (!value || typeof value !== 'object') return null;
  const x = /** @type {Record<string, unknown>} */ (value);
  const title=pair(x.title,120), craft=pair(x.craft,80);
  if (!title || !craft) return null;
  const materials=pair(x.materials,180), technique=pair(x.technique,180);
  return {title,craft,...(x.illustrative===true?{illustrative:true}:{}),...(materials?{materials}:{}),...(technique?{technique}:{})};
}
/** @param {unknown} value @param {number} [now] @returns {Entry[]} */
export function cleanEntries(value, now = Date.now()) {
  if (!Array.isArray(value)) return [];
  const seen = new Set();
  return value.flatMap(row => {
    if (!row || !Number.isFinite(row.savedAt) || row.savedAt > now || now-row.savedAt >= MAX_AGE_MS) return [];
    const item = cleanItem(row.item), identity=JSON.stringify(item);
    if (!item || seen.has(identity)) return [];
    seen.add(identity);
    return [{savedAt:row.savedAt,item}];
  }).sort((a,b)=>b.savedAt-a.savedAt).slice(0,MAX_COPIES);
}
/** @param {Storage} storage @param {number} [now] */
export function readEntries(storage,now=Date.now()){
  const raw=storage.getItem(OFFLINE_KEY);
  let entries=[];
  if(raw&&raw.length<=100000){try{entries=cleanEntries(JSON.parse(raw),now);}catch{}}
  const next=JSON.stringify(entries);
  // Expired or malformed copies never remain in the active library.
  if(raw!==null&&raw!==next){if(entries.length)storage.setItem(OFFLINE_KEY,next);else storage.removeItem(OFFLINE_KEY);}
  return entries;
}
/** @param {Storage} storage @param {PublicItem} item @param {number} [now] */
export function saveEntry(storage,item,now=Date.now()){
  const clean=cleanItem(item);
  if(!clean)throw new Error('Not public metadata');
  const next=cleanEntries([{savedAt:now,item:clean},...readEntries(storage,now)],now);
  storage.setItem(OFFLINE_KEY,JSON.stringify(next));return next;
}
/** @param {Storage} storage @param {PublicItem} item @param {number} [now] */
export function removeEntry(storage,item,now=Date.now()){
  const identity=JSON.stringify(item),next=readEntries(storage,now).filter(entry=>JSON.stringify(entry.item)!==identity);
  if(next.length)storage.setItem(OFFLINE_KEY,JSON.stringify(next));else storage.removeItem(OFFLINE_KEY);
  return next;
}
/** @param {Storage} storage */
export function clearEntries(storage){storage.removeItem(OFFLINE_KEY);}
