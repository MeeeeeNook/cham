import { clientIp } from '@/lib/auth';
import { hit } from '@/lib/limit';
import { Oops } from '@/lib/util';
import { checkChip, doneChip, donePlain, dropWriterBy, info, openChip, openPlain, pair, writerOf } from '@/lib/writer';

/** Cổng cho app ghi chip trên Android (thư mục android/). Khóa chỉ trả về cho máy đã ghép, qua HTTPS, từng chip một. */
const send = (status: number, body: object) => Response.json(body, { status, headers: { 'Cache-Control': 'no-store' } });
export async function POST(req: Request) {
  try {
    const b = (await req.json().catch(() => null)) as Record<string, unknown> | null;
    if (!b || typeof b !== 'object') return send(400, { error: 'Yêu cầu chưa đúng.' });
    if (b.op === 'pair') {
      if (!(await hit(`pair:${await clientIp()}`, 10, 900))) return send(429, { error: 'Nhập sai nhiều lần quá. Đợi 15 phút rồi thử lại.' });
      return send(200, await pair(b.code, b.device));
    }
    const w = await writerOf(req);
    if (!w) return send(401, { error: 'Máy này chưa ghép hoặc đã hết hạn. Lấy mã mới trên trang Chip NFC.' });
    if (!(await hit(`chip:${w.id}`, 1200, 3600))) return send(429, { error: 'Ghi nhanh quá, đợi vài phút.' });
    if (b.op === 'info') return send(200, { ...(await info(w, b.passport)), expiresAt: w.expiresAt.toISOString() });
    if (b.op === 'open') return send(200, await openChip(w, b));
    if (b.op === 'check') return send(200, await checkChip(b));
    if (b.op === 'done') return send(200, await doneChip(w, b));
    if (b.op === 'plain') return send(200, await openPlain(w, b));
    if (b.op === 'plain-done') return send(200, await donePlain(w, b));
    if (b.op === 'bye') { await dropWriterBy(w.id); return send(200, {}); }
    return send(400, { error: 'App đang dùng bản cũ. Tải bản mới trên trang Chip NFC.' });
  } catch (e) {
    if (e instanceof Oops) return send(422, { error: e.message.split('\u0001')[0] });
    console.error(e);
    return send(500, { error: 'Máy chủ gặp lỗi. Thử lại sau ít phút.' });
  }
}
