/** Đổi lịch âm Việt Nam sang lịch dương (múi giờ +7), theo thuật toán của Hồ Ngọc Đức. */
const PI = Math.PI, INT = Math.floor;
function jd(d: number, m: number, y: number) { const a = INT((14 - m) / 12), yy = y + 4800 - a, mm = m + 12 * a - 3; return d + INT((153 * mm + 2) / 5) + 365 * yy + INT(yy / 4) - INT(yy / 100) + INT(yy / 400) - 32045; }
function fromJd(j: number): [number, number, number] { const a = j + 32044, b = INT((4 * a + 3) / 146097), c = a - INT((b * 146097) / 4), d = INT((4 * c + 3) / 1461), e = c - INT((1461 * d) / 4), m = INT((5 * e + 2) / 153); return [e - INT((153 * m + 2) / 5) + 1, m + 3 - 12 * INT(m / 10), b * 100 + d - 4800 + INT(m / 10)]; }
function newMoon(k: number) {
  const T = k / 1236.85, T2 = T * T, T3 = T2 * T, dr = PI / 180;
  let J = 2415020.75933 + 29.53058868 * k + 0.0001178 * T2 - 0.000000155 * T3; J += 0.00033 * Math.sin((166.56 + 132.87 * T - 0.009173 * T2) * dr);
  const M = 359.2242 + 29.10535608 * k - 0.0000333 * T2 - 0.00000347 * T3, Mp = 306.0253 + 385.81691806 * k + 0.0107306 * T2 + 0.00001236 * T3, F = 21.2964 + 390.67050646 * k - 0.0016528 * T2 - 0.00000239 * T3, s = (x: number) => Math.sin(x * dr);
  let C = (0.1734 - 0.000393 * T) * s(M) + 0.0021 * s(2 * M); C = C - 0.4068 * s(Mp) + 0.0161 * s(2 * Mp) - 0.0004 * s(3 * Mp) + 0.0104 * s(2 * F) - 0.0051 * s(M + Mp) - 0.0074 * s(M - Mp) + 0.0004 * s(2 * F + M) - 0.0004 * s(2 * F - M) - 0.0006 * s(2 * F + Mp) + 0.001 * s(2 * F - Mp) + 0.0005 * s(2 * Mp + M);
  const dt = T < -11 ? 0.001 + 0.000839 * T + 0.0002261 * T2 - 0.00000845 * T3 - 0.000000081 * T * T3 : -0.000278 + 0.000265 * T + 0.000262 * T2;
  return INT(J + C - dt + 0.5 + 7 / 24);
}
function sun(j: number) { const T = (j - 0.5 - 7 / 24 - 2451545) / 36525, T2 = T * T, dr = PI / 180, M = 357.5291 + 35999.0503 * T - 0.0001559 * T2 - 0.00000048 * T * T2, L0 = 280.46645 + 36000.76983 * T + 0.0003032 * T2; const DL = (1.9146 - 0.004817 * T - 0.000014 * T2) * Math.sin(dr * M) + (0.019993 - 0.000101 * T) * Math.sin(dr * 2 * M) + 0.00029 * Math.sin(dr * 3 * M); let L = (L0 + DL) * dr; L -= PI * 2 * INT(L / (PI * 2)); return INT((L / PI) * 6); }
function month11(y: number) { const off = jd(31, 12, y) - 2415021, k = INT(off / 29.530588853), nm = newMoon(k); return sun(nm) >= 9 ? newMoon(k - 1) : nm; }
function leapAt(a11: number) { const k = INT((a11 - 2415021.076998695) / 29.530588853 + 0.5); let i = 1, arc = sun(newMoon(k + i)), last; do { last = arc; i++; arc = sun(newMoon(k + i)); } while (arc !== last && i < 14); return i - 1; }
/** Ngày dương của ngày âm (tháng thường, không nhuận). */
export function lunarToSolar(d: number, m: number, y: number): Date {
  const a = m < 11 ? month11(y - 1) : month11(y), b = m < 11 ? month11(y) : month11(y + 1), k = INT(0.5 + (a - 2415021.076998695) / 29.530588853);
  let off = m - 11; if (off < 0) off += 12;
  if (b - a > 365 && off >= leapAt(a)) off += 1;
  const [dd, mm, yy] = fromJd(newMoon(k + off) + d - 1);
  return new Date(Date.UTC(yy, mm - 1, dd, 5));
}
/** Tháng âm đủ hay thiếu: ngày 30 không phải tháng nào cũng có. */
export const hasDay30 = (m: number, y: number) => +(m === 12 ? lunarToSolar(1, 1, y + 1) : lunarToSolar(1, m + 1, y)) - +lunarToSolar(1, m, y) > 29.5 * 864e5;
