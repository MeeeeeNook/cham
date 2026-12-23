# CHẠM

Website cấp hộ chiếu số cho hàng thủ công Việt Nam. Web nhiều trang, chạy trên máy tính và điện thoại, tiếng Việt và tiếng Anh.

| Địa chỉ | Là gì |
|---|---|
| `/` | Trang chủ cho người mua |
| `/san-pham`, `/san-pham/ten-mon` | Danh sách và trang riêng của từng sản phẩm |
| `/p/MA` | Hộ chiếu của đúng một chiếc, đích đến của mã QR và chip NFC |
| `/nha-ban`, `/nha-ban/ten-xuong` | Các xưởng và trang riêng của từng xưởng |
| `/kham-pha`, `/bai/ten-bai` | Bài viết: chuyện nghề, cẩm nang, tự làm, du lịch, mẹo, cộng đồng |
| `/lang-nghe` | 22 làng nghề |
| `/quet`, `/tem-mau`, `/nhan-dien` | Quét tem, tem để quét thử, nhận diện bằng ảnh |
| `/xuong` | Trang giới thiệu cho nhà bán và cổng vào khu quản lý |
| `/hoi-dong` | Tóm tắt dự án cho hội đồng |
| `/quan-tri` | Quản trị, có thể đặt ở tên miền riêng bằng `ADMIN_HOST` |

Phần mua bán (giỏ, đơn, hoa hồng) không có trong web, dự kiến làm từ 03/2027. Các bảng cũ trong cơ sở dữ liệu vẫn giữ.

## Có gì

| Người dùng | Việc làm được |
|---|---|
| Khách | Xem sản phẩm, xưởng, bài viết; quét QR, chạm NFC; nhận diện bằng ảnh; hỏi xưởng, đặt lịch thăm |
| Người có tài khoản | Đứng tên món đồ, mở mã xác nhận chủ, sang tên, xin lại mã khi mất hộp, lưu, theo dõi xưởng, viết bài, bình luận |
| Nhà bán | Trang riêng của xưởng, sản phẩm và bài viết hai thứ tiếng, cấp hộ chiếu theo lô, in tem, gắn NFC, trả lời khách, thống kê, thành viên, gói |
| Ban quản lý làng | Số liệu tổng hợp của làng tại `/lang`, chỉ xem |
| Quản trị | Duyệt nhà bán, sản phẩm, bài viết; viết bài của CHẠM; đặt gói; chip NFC; báo cáo; người dùng; làng nghề; dữ liệu minh họa |

Nhà bán tự nhập tiếng Việt và tiếng Anh. Quản trị chỉ duyệt hoặc trả lại.

## Chạy trên máy

Cần Node 22 trở lên và Postgres.

```bash
cp .env.example .env.local   # sửa DATABASE_URL và SETUP_TOKEN
npm install
npm run db:migrate
npm run dev
```

Mở `/khoi-tao`, nhập `SETUP_TOKEN` để tạo quản trị viên đầu tiên. Sau đó vào Quản trị, Thêm, Cài đặt để tạo dữ liệu minh họa nếu cần. Thêm người: đặt `ADMIN_CODES` (mỗi mã dùng một lần), hoặc vào Quản trị, Người dùng, Cho làm quản trị.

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
tests          crypto.test.ts (vector chuẩn), e2e.mjs (chạy hết luồng, điện thoại và máy tính)
```

## Cách hoạt động

- **Hộ chiếu không sửa ngầm được.** Khi cấp, nội dung sản phẩm được chụp lại và băm SHA-256. Mỗi sự kiện sau đó nối vào chuỗi băm. Trang hộ chiếu kiểm tra lại mỗi lần mở.
- **QR** giúp tra hồ sơ nhưng có thể bị chụp lại, nên trang luôn nói rõ điều đó và theo dõi quét ở nhiều nơi.
- **NFC** dùng chế độ SUN của NTAG 424 DNA: mỗi lần chạm có chữ ký CMAC và bộ đếm tăng dần. Đường dẫn cũ bị từ chối. Tem ảo (số bắt đầu bằng FF) dùng cùng thuật toán để trình diễn.
- **Tiền gói** của xưởng được SePay báo về `/api/sepay` để tự bật gói.

## Kiểm thử

```bash
npm test
# máy chủ thử chạy với ANTHROPIC_API_KEY=thu ANTHROPIC_BASE_URL=http://localhost:3199 SEPAY_API_KEY=thu
BASE=http://localhost:3000 SETUP_TOKEN=... ADMIN_CODES=MA1,MA2 node tests/e2e.mjs   # cần cơ sở dữ liệu trống
```

Tài liệu giải thích cho nhóm: sửa `docs/so-tay/index.html` rồi chạy `node docs/so-tay/in.mjs`, ra `public/giai-thich-cham.pdf`.

Nội dung minh họa: `src/lib/demo-data.ts` (xưởng, sản phẩm), `src/lib/demo-posts.ts` (bài viết), `src/lib/villages.ts` (làng nghề, dữ liệu thật). Đổi nhiều thì tăng số ở `demo_3` trong `scripts/seed.ts` để lần triển khai sau nạp lại.

Mọi bảng nằm trong schema Postgres tên `cham`, nên có thể dùng chung một cơ sở dữ liệu với ứng dụng khác mà không đụng nhau.

### Mở rộng dữ liệu minh họa

Môi trường đã có dấu `demo_4` và xưởng mẫu gốc tự thêm 5 xưởng hư cấu,
10 thiết kế, 5 nhân vật nghệ nhân và 20 hồ sơ tài khoản minh họa.
Hồ sơ mới bị khóa; tài khoản QA đã đăng ký trùng chính xác tên/email được giữ nguyên mật khẩu và trạng thái, chỉ đánh dấu demo. Email dùng miền `example.invalid`. Không có đánh giá,
địa chỉ, điện thoại, hộ chiếu, chứng nhận, số liệu quét hay lượt mua giả.
Ảnh minh họa dựng riêng, không phải ảnh chụp hiện vật, tại `public/mau/demo-expansion`.
Giao dịch duy nhất đánh dấu đã nạp và tạo các hồ sơ; chạy lại không
tạo thêm và không ghi đè. Đặt `SEED_DEMO_EXPANSION=0` để tắt. Vercel Preview không tự nạp phần mở rộng, trừ khi người vận hành đã xác minh kho thử riêng và đặt `SEED_DEMO_EXPANSION=1`. Tương tự, phần nhập bài mẫu không tự chạy trên Preview nếu chưa đặt `SEED_DEMO_GUIDES=1`.
Nếu quản trị viên đã tạo đủ bộ mẫu gốc thủ công, hệ thống chỉ nhận diện lại khi cả năm slug xưởng và ba danh tính mẫu chính xác đều khớp. Không tự tạo dữ liệu minh họa trên web chưa có demo, không phục hồi demo đã xóa,
và không xóa các xưởng cũ dù thiếu dấu phiên bản.
