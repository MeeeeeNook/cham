# Bản sao ngoại tuyến

Khi đang có mạng, mở hộ chiếu công khai của một món đang hiển thị có hồ sơ nguyên vẹn và bấm **Lưu bản sao ngoại tuyến**. Mở **Bản sao đã lưu** rồi đánh dấu trang `/ngoai-tuyen/index.html` trong trình duyệt để tìm lại khi mất mạng. Bản lưu chỉ gồm tên món, nghề, chất liệu và kỹ thuật công khai có thể lưu an toàn, không có truyện kể tự do hay ảnh.

**Không phải bản sao hộ chiếu xác thực.** Không lưu URL hộ chiếu, mã QR / mã sở hữu, số thứ tự, tên người sở hữu, tên/địa chỉ nghệ nhân hay xưởng, dữ liệu tài khoản, lịch sử sở hữu, trạng thái thu hồi, xác minh NFC hoặc các mã sang tên. Không lưu HTML của trang hộ chiếu, kể cả khi người xem đã đăng nhập. Trang ngoại tuyến luôn báo không thể xác minh tính xác thực hay chủ sở hữu hiện tại; kết nối mạng rồi quét lại tem gốc. Không có chức năng nhận/sang tên ngoại tuyến. Các bản cùng mô tả được gom thành một vì không giữ định danh từng chiếc.

Mỗi trình duyệt giữ tối đa 20 bản trong 30 ngày; bản hết hạn bị bỏ và xóa khi mở thư viện. Dữ liệu chỉ ở thiết bị, không đồng bộ theo tài khoản; xóa bộ nhớ trình duyệt có thể làm mất bản sao. Có thể xóa từng bản hoặc toàn bộ bản và bộ nhớ giao diện. Không tự đăng ký Service Worker nếu người dùng chưa bấm lưu.

Service Worker chỉ có scope `/ngoai-tuyen/`, nhận đúng bốn tệp giao diện tĩnh đã định trước, lấy tài nguyên không có credential, không chuyển tiếp URL khác vào cache. Mỗi lần thay đổi tài nguyên giao diện tĩnh cần tăng phiên bản `CACHE_NAME` trong `store.mjs` và `sw.js`. Không có fallback tự động trên URL gốc `/p/...`, không cache API, admin, trang đăng nhập hoặc trang khác.

Kiểm thử độc lập cần trình duyệt cho phép Service Worker và local Postgres trống tên `cham_offline_test`, migration và seed mẫu; chạy app local bằng HTTPS hoặc localhost. Sau đó:

```bash
npm run typecheck
npm test
npm run build
BASE=http://127.0.0.1:3119 OFFLINE_TEST_DB=postgres://localhost:5459/cham_offline_test node tests/offline-copy.e2e.mjs
```

Không chạy kiểm thử vào Vercel. Kiểm thử tạo tài khoản, nhận tem chỉ trong kho dùng một lần để xác minh quyền riêng tư của trang đã đăng nhập.

Demo products retain a visible bilingual illustrative-data notice as public metadata in the offline copy. The copy never attests to real ownership or authenticity.
