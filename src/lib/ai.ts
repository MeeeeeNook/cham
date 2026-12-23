import 'server-only';
import { headers } from 'next/headers';
import { L } from '@/lib/fmt';
import { Oops } from './util';

type Part = { type: 'text'; text: string } | { type: 'image_url'; image_url: { url: string } };
const OFF = L('Tính năng AI chưa được bật. Các phần khác vẫn dùng bình thường.', 'The AI feature is not switched on yet. Everything else works.');
const BUSY = L('AI đang bận. Thử lại sau ít phút.', 'The AI is busy. Try again in a few minutes.');
const ODD = L('AI trả lời chưa rõ. Thử lại giúp nhé.', 'The AI answer was unclear. Please try again.');

/**
 * Dùng Claude nếu có thể: khóa Anthropic riêng, hoặc AI Gateway đi kèm kho Neon (nạp tiền trong Neon là chạy).
 * Không có thì dùng Gemini, hoặc một dịch vụ tương thích OpenAI.
 */
function claude() {
  const e = process.env;
  if (e.ANTHROPIC_API_KEY) return { name: 'Claude', url: `${(e.ANTHROPIC_BASE_URL || 'https://api.anthropic.com').replace(/\/$/, '')}/v1/messages`, head: { 'x-api-key': e.ANTHROPIC_API_KEY, 'anthropic-version': '2026-10-21' } as Record<string, string> };
  if (e.GEMINI_API_KEY || e.AI_API_KEY) return null;
  const base = e.CHAM_NEON_AI_GATEWAY_BASE_URL || e.NEON_AI_GATEWAY_BASE_URL, token = e.CHAM_NEON_AI_GATEWAY_TOKEN || e.NEON_AI_GATEWAY_TOKEN;
  return base && token ? { name: 'Claude qua Neon', url: `${base.replace(/\/$/, '')}/anthropic/v1/messages`, head: { Authorization: `Bearer ${token}`, 'anthropic-version': '2023-06-01' } as Record<string, string> } : null;
}
export const aiName = () => claude()?.name ?? (process.env.GEMINI_API_KEY ? 'Gemini' : process.env.AI_API_KEY || process.env.AI_GATEWAY_API_KEY ? 'Khóa khác' : null);
export const aiKeySet = () => aiName() !== null;

async function send(url: string, head: Record<string, string>, body: unknown, plain?: unknown, quiet = false) {
  const r = await fetch(url, { method: 'POST', signal: AbortSignal.timeout(50_000), headers: { 'Content-Type': 'application/json', ...head }, body: JSON.stringify(body) }).catch(() => null);
  if (r?.status === 400 && plain) return send(url, head, plain, undefined, quiet); // cổng nào chưa hiểu khuôn JSON thì nhờ mô hình tự trả JSON
  if (!r?.ok) {
    if (quiet) console.error('ai', r?.status);
    else console.error('ai', r?.status, (await r?.text().catch(() => ''))?.slice(0, 500));
    throw new Oops(r && [401, 402, 403].includes(r.status) ? OFF : BUSY);
  }
  return r.json();
}
/** Hỏi AI và nhận về JSON đúng khuôn. */
export async function askJson<T>(system: string, content: Part[], schema: Record<string, unknown>, max = 1200, quiet = false): Promise<T> {
  const e = process.env;
  let text: string | undefined;
  const c = claude();
  if (c) {
    const parts = content.map((p) => p.type === 'text' ? p : { type: 'image', source: { type: 'base64', media_type: 'image/jpeg', data: p.image_url.url.split(',')[1] } });
    // max_tokens tính cả phần suy nghĩ của mô hình nên cộng thêm.
    const body = { model: e.AI_MODEL || 'claude-haiku-5-5', max_tokens: max + 4000, system, messages: [{ role: 'user', content: parts }] };
    const r = await send(c.url, c.head, { ...body, output_config: { format: { type: 'json_schema', schema } } }, { ...body, system: `${system}\n\nChỉ trả về một đối tượng JSON đúng khuôn sau, không kèm chữ nào khác:\n${JSON.stringify(schema)}` }, quiet);
    text = (r.content as { type: string; text?: string }[] | undefined)?.filter((b) => b.type === 'text').at(-1)?.text;
  } else {
    const gem = e.GEMINI_API_KEY, key = gem || e.AI_API_KEY || e.AI_GATEWAY_API_KEY || (await headers()).get('x-vercel-oidc-token') || e.VERCEL_OIDC_TOKEN;
    if (!key) throw new Oops(OFF);
    const base = (e.AI_BASE_URL || (gem ? 'https://generativelanguage.googleapis.com/v1beta/openai' : 'https://ai-gateway.vercel.sh/v1')).replace(/\/$/, '');
    const r = await send(`${base}/chat/completions`, { Authorization: `Bearer ${key}` }, { model: e.AI_MODEL || (gem ? 'gemini-2.5-flash' : 'google/gemini-2.5-flash-lite'), max_tokens: max + 2000, messages: [{ role: 'system', content: system }, { role: 'user', content }], response_format: { type: 'json_schema', json_schema: { name: 'ket_qua', strict: true, schema } } }, undefined, quiet);
    text = r.choices?.[0]?.message?.content;
  }
  try { return JSON.parse(text!.slice(text!.indexOf('{'), text!.lastIndexOf('}') + 1)) as T; } catch { throw new Oops(ODD); }
}
