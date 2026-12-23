# Bộ sưu tập món đã lưu

Khách đăng nhập vào **Đã lưu, đang theo dõi** (`/yeu-thich`), tạo bộ sưu tập rồi chọn món đã lưu. Mỗi người có tối đa 40 bộ, mỗi bộ tối đa 100 món. Bỏ món khỏi bộ không bỏ món khỏi danh sách yêu thích. Đổi tên, thêm, bỏ hoặc xóa chỉ áp dụng cho bộ của mình.

- Mặc định riêng tư. Chủ bộ phải đánh dấu xác nhận và tạo đường dẫn thì mới chia sẻ được. Đường dẫn có mã ngẫu nhiên 32 byte, không lấy từ tên bộ hoặc mã tài khoản. Người có đường dẫn chỉ thấy tên bộ và thẻ sản phẩm đang được công khai. Không hiển thị tên, email, UUID tài khoản hoặc lịch sử riêng tư của người chia sẻ.
- Tắt chia sẻ đặt mã cũ về rỗng; bật lại phát mã mới. Đường dẫn đã tắt/xóa không mở lại được. Trang chia sẻ không nằm trong sitemap, dùng noindex, không cache tĩnh. Thông tin sản phẩm bị ẩn hoặc xưởng ngừng hoạt động không được hiển thị.
- Chủ bộ có thể thêm món khác sau khi chia sẻ; người giữ đường dẫn xem danh sách mới. Giao diện nhắc điều đó trước lúc bật chia sẻ. Không tự gửi link cho ai.
- Dữ liệu nằm riêng trong hai bảng `collections` và `collection_items`, không đổi bảng `favorites`. Xóa bộ chỉ xóa các bản ghi liên kết của bộ đó. Mọi server action kiểm tra người đang đăng nhập và chủ sở hữu; tài khoản xem thử bị chặn ghi như các phần khác của trang.

## Kiểm thử local

Dùng Postgres trống, chỉ trên localhost, tên `cham_collection_test`. Chạy migration rồi seed mẫu. Khởi động web local bằng cùng cơ sở dữ liệu. Nếu chạy bản build production ở HTTP local, thêm `INSECURE_COOKIE=1` để mô phỏng phiên. Không chạy test vào Vercel.

```bash
npm run typecheck
npm test
npm run build
BASE=http://127.0.0.1:3117 COLLECTIONS_TEST_DB=postgres://localhost:5457/cham_collection_test \
node tests/collections.e2e.mjs
```

Test mở hai tài khoản QA và phiên khách độc lập, kiểm riêng tư, thao tác qua giao diện, thử request sửa trái phép trong kho thử, hiển thị EN/VI, hủy/chia sẻ lại, xóa, và kiểm tra dữ liệu PostgreSQL. `SHOTS` nhận đường dẫn thư mục lưu ảnh desktop/mobile. Sau khi chạy, bỏ kho test dùng một lần; không đưa dữ liệu/test screenshot vào môi trường thật.
