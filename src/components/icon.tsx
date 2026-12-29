const P: Record<string, string> = {
  back: 'M15 5l-7 7 7 7', home: 'M4 11l8-7 8 7v9h-5v-6H9v6H4z', shop: 'M4 9l1.5-5h13L20 9M4 9v11h16V9M4 9c0 3 4 3 4 0 0 3 4 3 4 0 0 3 4 3 4 0 0 3 4 3 4 0', scan: 'M4 8V4h4M16 4h4v4M20 16v4h-4M8 20H4v-4M4 12h16',
  box: 'M4 8l8-4 8 4v9l-8 4-8-4zM4 8l8 4 8-4M12 12v9', user: 'M12 12a4 4 0 100-8 4 4 0 000 8zM4 21c1-5 4-7 8-7s7 2 8 7', bell: 'M6 17V11a6 6 0 0112 0v6l2 2H4zM10 21h4', cart: 'M3 4h3l2 11h10l2-8H7M9 20h.01M17 20h.01',
  chat: 'M4 5h16v11H10l-5 4v-4H4z', clock: 'M12 21a9 9 0 100-18 9 9 0 000 18zM12 7v5l3 2', mail: 'M3 6h18v12H3zM3 7l9 7 9-7', flag: 'M6 21V4h12l-3 4 3 4H6', phone: 'M6 3h4l2 5-3 2a11 11 0 005 5l2-3 5 2v4a2 2 0 01-2 2A16 16 0 014 5a2 2 0 012-2z', help: 'M12 21a9 9 0 100-18 9 9 0 000 18zM9.5 9.5a2.5 2.5 0 113.5 2.3c-.7.3-1 .8-1 1.7M12 17h.01', menu: 'M4 7h16M4 12h16M4 17h16', pin: 'M12 21c-4-5-6-8-6-11a6 6 0 0112 0c0 3-2 6-6 11zM12 12a2 2 0 100-4 2 2 0 000 4z',
  plus: 'M12 5v14M5 12h14', check: 'M5 13l4 4L19 7', warn: 'M12 4v10M12 19h.01', cross: 'M6 6l12 12M18 6L6 18', heart: 'M12 20C5 15 3 12 3 8.5a4.5 4.5 0 019-1 4.5 4.5 0 019 1c0 3.5-2 6.5-9 11.5z', share: 'M12 15V4M8 8l4-4 4 4M5 13v7h14v-7',
  search: 'M11 18a7 7 0 100-14 7 7 0 000 14zM16 16l5 5', mic: 'M12 15a3 3 0 003-3V6a3 3 0 00-6 0v6a3 3 0 003 3zM6 12a6 6 0 0012 0M12 18v3', grid: 'M4 4h7v7H4zM13 4h7v7h-7zM4 13h7v7H4zM13 13h7v7h-7z', more: 'M5 12h.01M12 12h.01M19 12h.01', order: 'M6 3h12v18l-3-2-3 2-3-2-3 2zM9 8h6M9 12h6',
  pass: 'M6 3h12v18H6zM12 13a3 3 0 100-6 3 3 0 000 6M9 17h6', light: 'M13 3L6 14h5l-1 7 7-11h-5z', camera: 'M4 8h4l2-3h4l2 3h4v11H4zM12 16a3 3 0 100-6 3 3 0 000 6', chart: 'M5 20V11M12 20V4M19 20v-6', shield: 'M12 3l8 3v6c0 5-3 7.5-8 9-5-1.5-8-4-8-9V6z', store: 'M4 9l1.5-5h13L20 9M5 9v11h14V9M10 20v-6h4v6', next: 'M9 5l7 7-7 7',
  in: 'M12 4v11M7 11l5 5 5-5M4 20h16', out: 'M12 16V5M7 9l5-5 5 5M4 20h16', tally: 'M10 6h10M10 12h10M10 18h10M4 6l1 1 2-2M4 12l1 1 2-2M4 18l1 1 2-2', stock: 'M4 3v18M20 3v18M4 11h16M4 19h16M7 11V6h5v5M13 19v-5h4v5', qr: 'M4 4h6v6H4zM14 4h6v6h-6zM4 14h6v6H4zM14 14h2v2M20 14v6M14 20h3',
};
export function Icon({ n, s = 24 }: { n: keyof typeof P | string; s?: number }) {
  const thick = n === 'more' ? 3.2 : n === 'warn' ? 2.6 : 1.9;
  return <svg width={s} height={s} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={thick} strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d={P[n]} /></svg>;
}
/** Họa tiết dệt chéo, dùng làm nền cho bìa hộ chiếu. */
export function Weave({ id = 'wv' }: { id?: string }) {
  return (
    <svg className="weave" aria-hidden="true"><defs><pattern id={id} width="56" height="56" patternUnits="userSpaceOnUse"><path d="M28 4l24 24-24 24L4 28zM28 15l13 13-13 13-13-13zM28 24l4 4-4 4-4-4zM0 0l6 6M56 0l-6 6M0 56l6-6M56 56l-6-6" fill="none" stroke="#fff" strokeWidth="2" /></pattern></defs><rect width="100%" height="100%" fill={`url(#${id})`} /></svg>
  );
}
export function Seal({ s = 34 }: { s?: number }) {
  return (
    <svg width={s} height={s} viewBox="0 0 100 100" role="img" aria-label="Dấu CHẠM"><rect x="4" y="4" width="92" height="92" rx="13" fill="#C9372C" /><rect x="12" y="12" width="76" height="76" rx="7" fill="none" stroke="#fff" strokeWidth="3" />
      <g fill="#fff" fontFamily="'Phudu Variable',sans-serif" fontWeight="700" fontSize="31" textAnchor="middle"><text x="50" y="47">CH</text><text x="50" y="78">ẠM</text></g></svg>
  );
}
export function Stamp({ top, bottom }: { top: string; bottom: string }) {
  return (
    <svg viewBox="0 0 100 100" aria-hidden="true"><defs><path id="ring" d="M50 50m-34 0a34 34 0 1 1 68 0a34 34 0 1 1 -68 0" /></defs>
      <g fill="none" stroke="#C9372C"><circle cx="50" cy="50" r="46" strokeWidth="3" /><circle cx="50" cy="50" r="25" strokeWidth="1.5" /></g>
      <g fill="#C9372C" fontFamily="'Be Vietnam Pro',sans-serif" fontWeight="700"><text fontSize="10" textLength="208"><textPath href="#ring">{top}</textPath></text><text x="50" y="54" fontSize="11" textAnchor="middle">{bottom}</text></g></svg>
  );
}
