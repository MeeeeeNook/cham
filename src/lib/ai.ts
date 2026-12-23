import 'server-only';
import { headers } from 'next/headers';
import { Oops } from './util';

type Part = { type: 'text'; text: string } | { type: 'image_url'; image_url: { url: string } };
/** Gọi mô hình qua Vercel AI Gateway hoặc dịch vụ tương thích OpenAI, yêu cầu trả JSON theo khuôn. */
export async function askJson<T>(system: string, content: Part[], schema: Record<string, unknown>): Promise<T> {
  const key = process.env.AI_API_KEY || process.env.AI_GATEWAY_API_KEY || (await headers()).get('x-vercel-oidc-token') || process.env.VERCEL_OIDC_TOKEN;
  if (!key) throw new Oops('Tính năng AI chưa được bật. Các phần khác vẫn dùng bình thường.');
  const r = await fetch(`${(process.env.AI_BASE_URL || 'https://ai-gateway.vercel.sh/v1').replace(/\/$/, '')}/chat/completions`, {
    method: 'POST', signal: AbortSignal.timeout(45_000), headers: { Authorization: `Bearer ${key}`, 'Content-Type': 'application/json' },
    body: JSON.stringify({ model: process.env.AI_MODEL || 'google/gemini-2.5-flash-lite', temperature: 0.2, max_tokens: 1200, messages: [{ role: 'system', content: system }, { role: 'user', content }], response_format: { type: 'json_schema', json_schema: { name: 'ket_qua', strict: true, schema } } }),
  }).catch(() => null);
  if (!r?.ok) {
    console.error('ai', r?.status, await r?.text().catch(() => ''));
    throw new Oops(r && [401, 402, 403].includes(r.status) ? 'Tính năng AI chưa được bật. Các phần khác vẫn dùng bình thường.' : 'AI đang bận. Thử lại sau ít phút.');
  }
  try { return JSON.parse((await r.json()).choices[0].message.content) as T; } catch { throw new Oops('AI trả lời chưa rõ. Thử lại giúp nhé.'); }
}
