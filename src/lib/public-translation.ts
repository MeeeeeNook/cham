// The provider receives only selected public text, never a caller-supplied body.
import { createHash } from 'node:crypto';

export type TranslationTarget = { kind: 'comment' | 'inquiry'; id: string; parentId: string; productId?: string };
export type TranslationText = { body: string } | { question: string; answer: string };
type Result = { ok: true; text: TranslationText } | { ok: false; reason: 'unavailable' | 'changed' | 'off' | 'busy' };
const uuid = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
export function targetOf(input: unknown): TranslationTarget | null {
  if (!input || typeof input !== 'object') return null;
  const t = input as TranslationTarget;
  if (!['comment', 'inquiry'].includes(t.kind) || typeof t.id !== 'string' || typeof t.parentId !== 'string' || !uuid.test(t.id) || !uuid.test(t.parentId)) return null;
  if (t.productId !== undefined && (t.kind !== 'inquiry' || typeof t.productId !== 'string' || !uuid.test(t.productId))) return null;
  return { kind: t.kind, id: t.id, parentId: t.parentId, ...(t.productId ? { productId: t.productId } : {}) };
}
export const sourceHash = (text: TranslationText) => createHash('sha256').update(JSON.stringify(text)).digest('hex');
const redact = (value: string) => value
  .replace(/[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,}/gi, '[contact omitted]')
  .replace(/(?:\+?\d[\d(). -]{6,}\d)/g, (part) => part.replace(/\D/g, '').length >= 8 ? '[contact omitted]' : part);
export const providerText = (text: TranslationText): TranslationText => 'body' in text
  ? { body: redact(text.body) } : { question: redact(text.question), answer: redact(text.answer) };
const valid = (text: TranslationText) => Object.values(text).every(v => typeof v === 'string' && v.trim() && v.length <= 1500);
function resultOf(source: TranslationText, output: unknown): TranslationText | null {
  if (!output || typeof output !== 'object') return null;
  const o = output as Record<string, unknown>, keys = Object.keys(source);
  if (Object.keys(o).length !== keys.length ||
      keys.some(k => typeof o[k] !== 'string' || !(o[k] as string).trim() || (o[k] as string).length > 4500)) return null;
  return providerText('body' in source ? { body: o.body as string } : { question: o.question as string, answer: o.answer as string });
}
type Dependencies = {
  read: (target: TranslationTarget) => Promise<TranslationText | null>;
  enabled: () => boolean;
  check: () => Promise<void>;
  spend: () => Promise<void>;
  translate: (source: TranslationText) => Promise<unknown>;
};
export function translationService() {
  const cache = new Map<string, { expires: number; text: TranslationText }>();
  return async (input: unknown, d: Dependencies): Promise<Result> => {
    const target = targetOf(input);
    if (!target) return { ok: false, reason: 'unavailable' };
    await d.check();
    const source = await d.read(target);
    if (!source || !valid(source)) return { ok: false, reason: 'unavailable' };
    if (!d.enabled()) return { ok: false, reason: 'off' };
    const hash = sourceHash(source), key = `v1:${JSON.stringify(target)}:${hash}`;
    const old = cache.get(key);
    if (old && old.expires > Date.now()) return { ok: true, text: old.text };
    if (old) cache.delete(key);
    await d.spend();
    const translated = resultOf(source, await d.translate(providerText(source)));
    if (!translated) return { ok: false, reason: 'busy' };
    const fresh = await d.read(target);
    if (!fresh || sourceHash(fresh) !== hash) return { ok: false, reason: 'changed' };
    if (cache.size >= 128) cache.delete(cache.keys().next().value!);
    cache.set(key, { expires: Date.now() + 3600000, text: translated });
    return { ok: true, text: translated };
  };
}
