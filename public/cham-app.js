/* Chỉ chạy trong app Android của CHẠM: nối in, chia sẻ, NFC của máy vào những hàm trình duyệt mà trang đã dùng sẵn. */
(() => {
  const A = window.ChamApp;
  if (!A) return;
  window.print = () => A.print(document.title);
  const b64 = (f) => new Promise((ok, no) => { const r = new FileReader(); r.onload = () => ok(String(r.result).split(',')[1]); r.onerror = no; r.readAsDataURL(f); });
  const def = (k, v) => Object.defineProperty(navigator, k, { value: v, configurable: true });
  def('canShare', (d) => !d?.files || d.files.length === 1);
  def('share', async (d) => { if (d.files?.length) A.shareFile(d.files[0].name, d.files[0].type, await b64(d.files[0])); else A.share(d.title || '', [d.text, d.url].filter(Boolean).join('\n')); });
  /* Web NFC: mỗi lúc chỉ có một việc, việc mới thay việc cũ. */
  let now = null;
  const stop = (me) => { if (now === me) { now = null; A.nfc('', ''); } };
  const start = (me, kind, data, signal) => {
    if (signal?.aborted) return Promise.reject(new DOMException('', 'AbortError'));
    now?.fail?.(new DOMException('', 'AbortError')); now = me;
    const e = A.nfc(kind, data);
    if (e) { now = null; return Promise.reject(new DOMException(e, 'NotReadableError')); }
    signal?.addEventListener('abort', () => { me.fail?.(new DOMException('', 'AbortError')); stop(me); });
    return null;
  };
  window.NDEFReader = class {
    scan(o) { const me = { read: (uid) => this.onreading?.({ serialNumber: uid.match(/../g).join(':').toLowerCase() }) }; return start(me, 'doc', '', o?.signal) ?? Promise.resolve(); }
    write(m, o) { return new Promise((ok, no) => { const me = { ok: () => { ok(); stop(me); }, fail: no }; const x = start(me, 'ghi', String(m.records[0].data), o?.signal); if (x) x.catch(no); }); }
  };
  window.chamNfc = (kind, v) => { const n = now; if (kind === 'uid') n?.read?.(v); else if (kind === 'ok') n?.ok?.(); else if (kind === 'loi' && n?.fail) { n.fail(new DOMException(v, 'NetworkError')); stop(n); } };
  /* Thanh trạng thái theo màu đầu trang. Chỉ đo khi trang đổi hoặc khi cuộn, mỗi khung hình nhiều nhất một lần. */
  let last = null, due = 0;
  const look = () => { due = 0; const h = document.querySelector('.hub,.auth .cover,.pp-cover'), r = h && h.getBoundingClientRect(), dark = !!r && r.height > 0 && r.bottom > 40 && r.top < 30; if (dark !== last) A.bar((last = dark)); };
  const soon = () => { if (!due) due = requestAnimationFrame(look); };
  addEventListener('scroll', soon, { passive: true }); addEventListener('resize', soon); addEventListener('pageshow', soon);
  new MutationObserver(soon).observe(document.documentElement, { childList: true, subtree: true });
  /* Bàn phím mở thì cất thanh dưới, để không che ô đang gõ. */
  let tall = 0, wide = 0;
  const keys = () => { if (innerWidth !== wide) { wide = innerWidth; tall = 0; } tall = Math.max(tall, innerHeight); document.documentElement.classList.toggle('kb', innerHeight < tall * .78); };
  addEventListener('resize', keys); keys(); soon();
})();
