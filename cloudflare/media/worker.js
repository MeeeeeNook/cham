// Kho ảnh CHẠM trên Cloudflare R2. Ai cũng đọc được ảnh theo mã; chỉ máy chủ CHẠM ghi được (chữ ký HMAC, hết hạn sau 60 giây).
const ID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/;
const hex = (s) => new Uint8Array((s.match(/../g) ?? []).map((x) => parseInt(x, 16)));
export default {
  async fetch(req, env) {
    const id = new URL(req.url).pathname.slice(1);
    if (!ID.test(id)) return new Response('Not found', { status: 404 });
    if (req.method === 'GET' || req.method === 'HEAD') {
      const o = await env.BUCKET.get(id);
      if (!o) return new Response('Not found', { status: 404 });
      return new Response(req.method === 'HEAD' ? null : o.body, { headers: { 'Content-Type': o.httpMetadata?.contentType ?? 'application/octet-stream', 'Cache-Control': 'public, max-age=31536000, immutable', 'X-Content-Type-Options': 'nosniff', 'Content-Security-Policy': "default-src 'none'" } });
    }
    if (req.method === 'PUT') {
      const mime = req.headers.get('Content-Type') ?? '', exp = req.headers.get('X-Expires') ?? '', sig = req.headers.get('X-Signature') ?? '';
      const now = Date.now() / 1000;
      if (!/^image\/(jpeg|png|webp|svg\+xml)$/.test(mime) || !/^\d+$/.test(exp) || +exp < now || +exp > now + 300 || !/^[0-9a-f]{64}$/.test(sig)) return new Response('Bad request', { status: 400 });
      const key = await crypto.subtle.importKey('raw', new TextEncoder().encode(env.SECRET), { name: 'HMAC', hash: 'SHA-256' }, false, ['verify']);
      if (!(await crypto.subtle.verify('HMAC', key, hex(sig), new TextEncoder().encode(`PUT|${id}|${mime}|${exp}`)))) return new Response('Forbidden', { status: 403 });
      const body = await req.arrayBuffer();
      if (body.byteLength > 2_000_000) return new Response('Too large', { status: 413 });
      await env.BUCKET.put(id, body, { httpMetadata: { contentType: mime } });
      return new Response(null, { status: 204 });
    }
    return new Response('Method not allowed', { status: 405 });
  },
};
