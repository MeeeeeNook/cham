/** Chuỗi VietQR (chuẩn EMVCo của NAPAS) để ứng dụng ngân hàng tự điền người nhận, số tiền, nội dung. */
export const BANKS: Record<string, string> = {
  '970436': 'Vietcombank', '970415': 'VietinBank', '970418': 'BIDV', '970405': 'Agribank', '970422': 'MB Bank', '970407': 'Techcombank',
  '970416': 'ACB', '970432': 'VPBank', '970423': 'TPBank', '970403': 'Sacombank', '970437': 'HDBank', '970441': 'VIB', '970443': 'SHB',
  '970448': 'OCB', '970426': 'MSB', '970440': 'SeABank', '970431': 'Eximbank', '970449': 'LPBank', '970454': 'BVBank', '970428': 'Nam A Bank',
};
const f = (id: string, v: string) => id + String(v.length).padStart(2, '0') + v;
export function crc16(s: string) {
  let c = 0xffff;
  for (const ch of s) {
    c ^= ch.charCodeAt(0) << 8;
    for (let i = 0; i < 8; i++) c = c & 0x8000 ? ((c << 1) ^ 0x1021) & 0xffff : (c << 1) & 0xffff;
  }
  return c.toString(16).toUpperCase().padStart(4, '0');
}
export function vietqr(bin: string, account: string, amount: number, memo: string) {
  const s = f('00', '01') + f('01', '12')
    + f('38', f('00', 'A000000727') + f('01', f('00', bin) + f('01', account)) + f('02', 'QRIBFTTA'))
    + f('53', '704') + f('54', String(amount)) + f('58', 'VN') + f('62', f('08', memo.slice(0, 25))) + '6304';
  return s + crc16(s);
}
