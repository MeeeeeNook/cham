# CHẠM

Ứng dụng web cấp hộ chiếu số cho hàng thủ công Việt Nam. Thiết kế cho điện thoại trước.

- `/` là trang giới thiệu dự án (`public/gioi-thieu.html`).
- `/kham-pha` là ứng dụng: người mua, cơ sở (`/xuong`), quản trị (`/quan-tri`).

## Có gì

| Người dùng | Việc làm được |
|---|---|
| Người mua | Quét QR, chạm NFC, xem hộ chiếu Việt/Anh, tìm và đặt mua, trả tiền khi nhận hoặc VietQR, tủ đồ, tặng lại, đánh giá, báo hàng đáng ngờ, nhận diện bằng ảnh (AI) |
| Cơ sở | Hồ sơ, nghệ nhân, sản phẩm (nói thành chữ, AI viết giúp), cấp hộ chiếu theo lô, in tem A4, gắn NFC, đơn hàng, thống kê quét, cảnh báo tem bị sao chép, mời thành viên, mua gói |
| Quản trị | Duyệt cơ sở, xác nhận gói, cấp chip NFC, xử lý báo cáo, người dùng, làng nghề, dữ liệu mẫu |

## Chạy trên máy

Cần Node 22 trở lên và Postgres.

```bash
cp .env.example .env.local   # sửa DATABASE_URL và SETUP_TOKEN
npm install
npm run db:migrate
npm run dev
```

Mở `/khoi-tao`, nhập `SETUP_TOKEN` để tạo quản trị viên đầu tiên. Sau đó vào Quản trị, Thêm, Cài đặt để tạo dữ liệu mẫu nếu cần. Thêm người: đặt `ADMIN_CODES` (mỗi mã dùng một lần), hoặc vào Quản trị, Người dùng, Cho làm quản trị.

## Triển khai

Vercel tự build khi đẩy lên nhánh `main`. Lệnh build chạy migration trước. Biến môi trường xem trong `.env.example`; Neon tự gắn `DATABASE_URL`.

## Mã nguồn

```
src/db         lược đồ Postgres (Drizzle)
src/lib        nghiệp vụ: auth, passport (băm, nhật ký, rủi ro), nfc (NTAG 424 DNA), vietqr, orders
src/actions    server action, mỗi hành động tự kiểm tra quyền
src/app        màn hình
drizzle        migration SQL. Sửa schema.ts rồi chạy npm run db:generate
tests          crypto.test.ts (vector chuẩn), e2e.mjs (chạy hết luồng trên khung iPhone)
```

## Cách hoạt động

- **Hộ chiếu không sửa ngầm được.** Khi cấp, nội dung sản phẩm được chụp lại và băm SHA-256. Mỗi sự kiện sau đó nối vào chuỗi băm. Trang hộ chiếu kiểm tra lại mỗi lần mở.
- **QR** giúp tra hồ sơ nhưng có thể bị chụp lại, nên trang luôn nói rõ điều đó và theo dõi quét ở nhiều nơi.
- **NFC** dùng chế độ SUN của NTAG 424 DNA: mỗi lần chạm có chữ ký CMAC và bộ đếm tăng dần. Đường dẫn cũ bị từ chối. Tem thử (số bắt đầu bằng FF) dùng cùng thuật toán để trình diễn.
- **Tiền hàng** đi thẳng vào tài khoản cơ sở. Hệ thống không giữ tiền và chưa tự đối soát ngân hàng.

## Kiểm thử

```bash
npm test
BASE=http://localhost:3000 SETUP_TOKEN=... ADMIN_CODES=MA1,MA2 node tests/e2e.mjs   # cần cơ sở dữ liệu trống
```

Mọi bảng nằm trong schema Postgres tên `cham`, nên có thể dùng chung một cơ sở dữ liệu với ứng dụng khác mà không đụng nhau.
