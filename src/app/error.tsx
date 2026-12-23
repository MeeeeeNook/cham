'use client';
export default function Err({ reset }: { reset: () => void }) { return <main className="auth"><h1>Trang gặp lỗi</h1><p className="muted">Dữ liệu của bạn không bị mất. Thử tải lại, nếu vẫn lỗi hãy quay lại sau ít phút.</p><button className="btn" onClick={reset}>Tải lại</button><a className="btn alt" href="/kham-pha">Về trang chính</a></main>; }
