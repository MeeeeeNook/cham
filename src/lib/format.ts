export const money = (n: number) => n.toLocaleString('vi-VN') + ' đ';
export const num = (n: number) => n.toLocaleString('vi-VN');
const TZ = 'Asia/Ho_Chi_Minh';
export const day = (d: Date | string) => new Date(d).toLocaleDateString('vi-VN', { day: '2-digit', month: '2-digit', year: 'numeric', timeZone: TZ });
export const when = (d: Date | string) => new Date(d).toLocaleString('vi-VN', { hour: '2-digit', minute: '2-digit', day: '2-digit', month: '2-digit', year: 'numeric', timeZone: TZ });
export function ago(d: Date | string) {
  const m = Math.floor((Date.now() - new Date(d).getTime()) / 60000);
  if (m < 1) return 'vừa xong';
  if (m < 60) return `${m} phút trước`;
  if (m < 1440) return `${Math.floor(m / 60)} giờ trước`;
  if (m < 10080) return `${Math.floor(m / 1440)} ngày trước`;
  return day(d);
}
export const today = () => new Date().toLocaleDateString('en-CA', { timeZone: TZ });

export const CRAFTS = {
  gom: 'Gốm sứ', lua: 'Lụa, tơ tằm', det: 'Dệt, thổ cẩm', may: 'Mây, tre, cói', sonmai: 'Sơn mài', go: 'Mộc, chạm khắc gỗ',
  non: 'Nón lá', giay: 'Giấy, tranh dân gian', kimloai: 'Đúc đồng, kim hoàn', da: 'Đá mỹ nghệ', theu: 'Thêu, ren', khac: 'Nghề khác',
} as const;
export type Craft = keyof typeof CRAFTS;
export const craftName = (k: string) => CRAFTS[k as Craft] ?? 'Nghề thủ công';
export const isCraft = (k: string): k is Craft => k in CRAFTS;

export const ORDER_STATUS = { pending: 'Chờ xác nhận', confirmed: 'Đang chuẩn bị', shipping: 'Đang giao', done: 'Hoàn tất', cancelled: 'Đã hủy' } as const;
export const WORKSHOP_STATUS = { pending: 'Chờ duyệt', approved: 'Đang hoạt động', rejected: 'Cần sửa hồ sơ', suspended: 'Tạm khóa' } as const;
export const PRODUCT_STATUS = { draft: 'Bản nháp', pending: 'Chờ duyệt', rejected: 'Cần sửa', active: 'Đang hiển thị', archived: 'Đã ẩn' } as const;
export const EVENT = { issued: 'Cấp hộ chiếu', nfc: 'Gắn tem NFC', shipped: 'Gửi cho người mua', claimed: 'Có chủ sở hữu', transferred: 'Đổi chủ sở hữu', recalled: 'Thu hồi', restored: 'Khôi phục' } as const;
export const REPORT_REASON = { fake: 'Nghi hàng nhái', tag: 'Tem bị sao chép hoặc tráo', wrong: 'Hồ sơ không khớp món đồ', other: 'Lý do khác' } as const;

export const PROVINCES = ['An Giang', 'Bắc Ninh', 'Cà Mau', 'Cao Bằng', 'Cần Thơ', 'Đà Nẵng', 'Đắk Lắk', 'Điện Biên', 'Đồng Nai', 'Đồng Tháp', 'Gia Lai', 'Hà Nội', 'Hà Tĩnh', 'Hải Phòng', 'Huế', 'Hưng Yên', 'Khánh Hòa', 'Lai Châu', 'Lạng Sơn', 'Lào Cai', 'Lâm Đồng', 'Nghệ An', 'Ninh Bình', 'Phú Thọ', 'Quảng Ngãi', 'Quảng Ninh', 'Quảng Trị', 'Sơn La', 'Tây Ninh', 'Thái Nguyên', 'Thanh Hóa', 'TP. Hồ Chí Minh', 'Tuyên Quang', 'Vĩnh Long'];

export const FREE_PASSPORTS = 10;
export const PLANS = {
  starter: { name: 'Starter', price: 1_500_000, limit: 300, nfc: false, exportData: false, who: 'Hộ sản xuất, tổ hợp tác nhỏ', has: ['Tối đa 300 hộ chiếu mỗi năm', 'Tem QR và mã sở hữu', 'Trang giới thiệu xưởng, có tiếng Anh'] },
  pro: { name: 'Pro', price: 4_900_000, limit: 3000, nfc: true, exportData: false, who: 'Xưởng bán cho khách du lịch', has: ['Tối đa 3.000 hộ chiếu mỗi năm', 'Gắn tem NFC, mỗi lần chạm ra một mã mới', 'Gắn chip được cho cả món đã cấp hộ chiếu từ trước'] },
  export: { name: 'Export', price: 15_000_000, limit: 1_000_000, nfc: true, exportData: true, who: 'Doanh nghiệp xuất khẩu', has: ['Không giới hạn hộ chiếu', 'Hồ sơ song ngữ Việt, Anh', 'Tệp dữ liệu máy đọc được cho nhà nhập khẩu'] },
} as const;
export type Plan = keyof typeof PLANS;
export const isPlan = (k: string): k is Plan => k in PLANS;
export const MAX_BATCH = 500;
const CITY: Record<string, string> = { Hanoi: 'Hà Nội', 'Ho Chi Minh City': 'TP. Hồ Chí Minh', 'Da Nang': 'Đà Nẵng', Hue: 'Huế', Haiphong: 'Hải Phòng', 'Hai Phong': 'Hải Phòng', 'Can Tho': 'Cần Thơ', 'Nha Trang': 'Nha Trang', 'Hoi An': 'Hội An', 'Da Lat': 'Đà Lạt', 'Bac Ninh': 'Bắc Ninh', 'Ninh Binh': 'Ninh Bình', 'Vung Tau': 'Vũng Tàu', 'Ha Long': 'Hạ Long', 'Thai Nguyen': 'Thái Nguyên', Vinh: 'Vinh', 'Thanh Hoa': 'Thanh Hóa' };
/** Tên thành phố từ địa chỉ mạng viết không dấu, đổi về cách viết quen thuộc. */
export const cityName = (c: string | null) => (c ? CITY[c] ?? c : 'Không rõ');
