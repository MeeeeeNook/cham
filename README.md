# CHẠM

Ứng dụng web cấp hộ chiếu số cho hàng thủ công Việt Nam. Thiết kế cho điện thoại trước.

- `/` là trang chủ cho người mua.
- `/xuong` là trang giới thiệu và cổng cho chủ cơ sở.
- `/hoi-dong` là hồ sơ dự án cho hội đồng thi (`public/gioi-thieu.html`).
- `/kham-pha` là ứng dụng, `/quan-tri` là khu quản trị.

Phần mua bán (giỏ, đơn, hoa hồng) đã gỡ khỏi ứng dụng, dự kiến làm từ 03/2027. Các bảng cũ trong cơ sở dữ liệu vẫn giữ.

## Có gì

| Người dùng | Việc làm được |
|---|---|
| Người mua | Quét QR, chạm NFC, xem hộ chiếu, xem quy trình làm từng bước có ảnh, tìm theo nghề và làng, tủ đồ, tặng lại, báo hàng đáng ngờ, nhận diện bằng ảnh (AI). Mọi màn có tiếng Việt và tiếng Anh |
| Cơ sở | Bảng điều khiển cho máy tính (thanh bên, bảng, biểu đồ, xem trước khi gõ), dùng được trên điện thoại. Hồ sơ, nghệ nhân, sản phẩm và công đoạn có ảnh, cấp hộ chiếu theo lô, in tem A4, gắn NFC, thống kê quét, cảnh báo tem bị chép, thành viên, gói |
| Ban quản lý làng | Số liệu tổng hợp của làng tại `/lang`, chỉ xem |
| Quản trị | Duyệt cơ sở, duyệt và dịch sản phẩm trước khi đăng, xác nhận gói, sổ tay PDF, danh bạ trang, kết nối dịch vụ, cấp chip NFC, xử lý báo cáo, người dùng, làng nghề, dữ liệu mẫu |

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

Vercel tự build khi đẩy lên nhánh `main`. Lệnh build chạy migration trước. Biến môi trường xem trong `.env.example`.

- **Cơ sở dữ liệu.** Kho Neon riêng nối với Connection Name `CHAM`, được ưu tiên hơn `DATABASE_URL`. Lần build đầu tự chép dữ liệu từ kho cũ nếu kho riêng còn trống.
- **Ảnh.** Cloudflare R2 qua Worker `cloudflare/media`. Không đặt `MEDIA_URL` thì ảnh nằm trong Postgres.
- **AI.** Claude, qua `ANTHROPIC_API_KEY` hoặc AI Gateway của kho Neon. Có thể thay bằng `GEMINI_API_KEY`.
- **Địa chỉ quản trị.** Đặt `ADMIN_HOST` và `SITE_URL` thì khu quản trị chuyển sang tên miền riêng.

## Mã nguồn

```
src/db         lược đồ Postgres (Drizzle)
src/lib        nghiệp vụ: auth, passport (băm, nhật ký, rủi ro), nfc (NTAG 424 DNA), vietqr
src/actions    server action, mỗi hành động tự kiểm tra quyền
src/app        màn hình
drizzle        migration SQL. Sửa schema.ts rồi chạy npm run db:generate
tests          crypto.test.ts (vector chuẩn), e2e.mjs (chạy hết luồng trên khung iPhone)
```

## Cách hoạt động

- **Hộ chiếu không sửa ngầm được.** Khi cấp, nội dung sản phẩm được chụp lại và băm SHA-256. Mỗi sự kiện sau đó nối vào chuỗi băm. Trang hộ chiếu kiểm tra lại mỗi lần mở.
- **QR** giúp tra hồ sơ nhưng có thể bị chụp lại, nên trang luôn nói rõ điều đó và theo dõi quét ở nhiều nơi.
- **NFC** dùng chế độ SUN của NTAG 424 DNA: mỗi lần chạm có chữ ký CMAC và bộ đếm tăng dần. Đường dẫn cũ bị từ chối. Tem thử (số bắt đầu bằng FF) dùng cùng thuật toán để trình diễn.
- **Tiền gói** của cơ sở được SePay báo về `/api/sepay` để tự bật gói.

## Kiểm thử

```bash
npm test
# máy chủ thử chạy với ANTHROPIC_API_KEY=thu ANTHROPIC_BASE_URL=http://localhost:3199 SEPAY_API_KEY=thu
BASE=http://localhost:3000 SETUP_TOKEN=... ADMIN_CODES=MA1,MA2 node tests/e2e.mjs   # cần cơ sở dữ liệu trống
```

Sổ tay vận hành: sửa `docs/so-tay/index.html` rồi chạy `node docs/so-tay/in.mjs`.

Mọi bảng nằm trong schema Postgres tên `cham`, nên có thể dùng chung một cơ sở dữ liệu với ứng dụng khác mà không đụng nhau.
