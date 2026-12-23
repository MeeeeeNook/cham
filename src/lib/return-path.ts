/** Chỉ quay lại đường dẫn trong ứng dụng, kể cả sau khi trình duyệt chuẩn hóa. */
const LOCAL = 'https://cham.invalid';
export function safeNext(value: unknown): string {
  if (typeof value !== 'string' || !/^\/(?![\/\\])[^\s\\\x00-\x1f\x7f]*$/.test(value)) return '/';
  try {
    const url = new URL(value, LOCAL);
    // Chặn đường dẫn có thể biến thành URL tương đối theo giao thức khi được giải mã hay chuẩn hóa.
    if (url.origin !== LOCAL || url.pathname.startsWith('//') || /%2f|%5c/i.test(url.pathname)) return '/';
    return url.pathname + url.search + url.hash;
  } catch { return '/'; }
}

/** "Xem trước" chỉ nên đưa khách tới một trang đọc được mà không cần đăng nhập. */
const PUBLIC_ROOTS = new Set(['p', 'san-pham', 'nha-ban', 'nghe-nhan', 'lang-nghe', 'kham-pha', 'bai', 'quet', 'tem', 'tem-mau', 'nhan-dien', 'nhan-qua', 'tim', 'huong-dan', 'hoi-dap', 've-cham', 'lien-he', 'dieu-khoan', 'bao-cao', 'hoi-dong']);
export function browseNext(value: unknown): string {
  const next = safeNext(value);
  const path = new URL(next, LOCAL).pathname;
  if (path === '/' || path === '/xuong' || PUBLIC_ROOTS.has(path.split('/')[1])) return next;
  // Ví dụ: /tu-do hay /xuong/mo sẽ chuyển khách trở lại màn đăng nhập.
  return '/';
}
