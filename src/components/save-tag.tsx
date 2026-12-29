'use client';
import { useState } from 'react';
import { useF } from './lang';

/** Vẽ một tem QR thành ảnh PNG 40 x 50 mm ở 300 dpi, để gửi máy in tem nhỏ hoặc cất trong máy. */
export function SaveTag({ svg, name, line, code, className = 'btn alt full' }: { svg: string; name: string; line: string; code: string; className?: string }) {
  const { t } = useF(), [msg, setMsg] = useState('');
  async function make() {
    const W = 472, H = 590, c = document.createElement('canvas'); c.width = W; c.height = H;
    const g = c.getContext('2d')!; g.fillStyle = '#fff'; g.fillRect(0, 0, W, H); g.fillStyle = '#000'; g.textAlign = 'center';
    const i = new Image(); i.src = `data:image/svg+xml;charset=utf-8,${encodeURIComponent(svg.replace('<svg', '<svg width="348" height="348"'))}`; await i.decode();
    g.imageSmoothingEnabled = false; g.drawImage(i, 62, 34, 348, 348);
    const font = getComputedStyle(document.body).fontFamily; await document.fonts.ready;
    const fit = (s: string, size: number, weight: number, y: number) => { let z = size; do g.font = `${weight} ${z}px ${font}`; while (g.measureText(s).width > W - 40 && --z > 14); g.fillText(s, W / 2, y); };
    fit(name, 34, 700, 440); fit(line, 24, 500, 480); fit(code, 32, 700, 528); fit('Quét để xem ai làm. Scan to see who made it.', 18, 500, 564);
    return new Promise<Blob | null>((r) => c.toBlob(r, 'image/png'));
  }
  return <div className="stack s"><button type="button" className={className} onClick={async () => {
    setMsg('');
    try {
      const b = await make(); if (!b) throw 0;
      const f = new File([b], `tem-${code}.png`, { type: 'image/png' });
      if (navigator.canShare?.({ files: [f] })) { try { await navigator.share({ files: [f] }); } catch { /* người dùng đóng bảng chia sẻ */ } return; }
      const a = document.createElement('a'); a.href = URL.createObjectURL(f); a.download = f.name; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 5000);
    } catch { setMsg(t('Chưa lưu được ảnh. Bạn dùng nút In tem nhé.', 'The image could not be saved. Use Print instead.')); }
  }}>{t('Lưu ảnh tem', 'Save the QR tag')}</button>{msg && <p className="msg warn" role="status">{msg}</p>}</div>;
}
