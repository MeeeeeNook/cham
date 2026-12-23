# Nạp bài mẫu an toàn

Tệp JSON chứa danh sách bài gồm `slug`, `kind`, `village` (slug làng nếu có), `craft` (mã nghề hoặc rỗng), `title`, `excerpt`, `body` (cặp Việt/Anh theo thứ tự), `tags` và `sources` (URL gốc để chủ dự án đối chiếu). Không chèn nguồn vào thân bài. Chỉ nạp bài đã kiểm tra nội dung và bản quyền.

Kiểm tra tệp trước, **không cần cơ sở dữ liệu**:
```bash
node --require ./scripts/no-server-only.cjs --import tsx scripts/import-demo-guides.ts path/to/guides.json
```

Sau khi chủ dự án duyệt nội dung và chọn cơ sở dữ liệu minh họa, nạp bằng lệnh dưới đây. Ví dụ chỉ cho máy thử:
```bash
SEED_DEMO=1 DATABASE_URL=postgres://localhost:5449/cham_dev DEMO_GUIDES_TARGET=localhost:5449/cham_dev \
node --require ./scripts/no-server-only.cjs --import tsx scripts/import-demo-guides.ts --apply path/to/guides.json
```

`DEMO_GUIDES_TARGET` phải là host (kèm port nếu có) + tên DB, không có mật khẩu. Kết nối chọn theo quy tắc CHAM của ứng dụng, không theo đuôi tệp. Không chạy trên kho thật khi chưa được chủ dự án cho phép. Không chạy lệnh CLI từ build hoặc deploy. Quy trình seed riêng có thể gọi cùng hàm khi đã xác minh bộ demo_4 gốc tồn tại trước lần chạy; đặt SEED_DEMO_GUIDES=0 để tắt nạp tự động. Không gọi tự động trên cơ sở dữ liệu mới hoặc đã xóa mẫu. Vercel Preview mặc định không nạp bài dù có demo_4; chỉ đặt SEED_DEMO_GUIDES=1 sau khi xác minh kết nối đến kho thử riêng.

Chỉ tạo bài khi kho có dấu demo_4 và ít nhất một xưởng minh họa gốc khớp slug. Dùng tài khoản biên tập riêng CHẠM (Demo), khóa đăng nhập, không có số điện thoại thật. Nếu slug hoặc tiêu đề đã tồn tại, bỏ qua và không sửa. Mỗi bài được gắn `demo=true`, không tạo lượt xem, thích, bình luận, đánh giá hay người dùng giả tham gia. Bài có làng không tồn tại làm cả lượt nạp thất bại, không ghi một phần. Tệp nguồn là hồ sơ rà soát nội bộ, không nằm trong trang khách. Không có ảnh nếu chưa có quyền ảnh phù hợp. Xóa dữ liệu minh họa theo điều hành sẵn có sẽ xóa các bài này, nên bộ nhập không tự tái tạo sau khi đã xóa xưởng mẫu gốc.

## Kiểm thử tương tác (chỉ kho dùng một lần)

Tạo cơ sở dữ liệu Postgres trống tại localhost với tên `cham_demo_smoke`; chạy migration, seed mẫu rồi import JSON. Chạy app local vào chính kho đó, sau đó:

```bash
BASE=http://127.0.0.1:3113 DEMO_GUIDES_SMOKE_DB=postgres://localhost:5453/cham_demo_smoke node tests/demo-guide-smoke.mjs
```

Kiểm thử sinh tài khoản QA riêng có địa chỉ `@cham.test` trong kho dùng một lần, mở bài trên màn hình iPhone, đăng nhập, đánh dấu Hữu ích, lưu và bình luận ghi rõ QA. Kiểm cả hành vi và bản ghi DB. Không chạy vào Vercel. Không đưa tương tác QA lên trang thật; bỏ kho dùng một lần sau khi hoàn tất.

Bốn tệp `travel.json`, `consumer.json`, `consumer-extra.json`, `diy.json` là bản đề xuất nội dung đã có nguồn để nhóm rà soát. Chạy bốn tệp cùng một lượt để phát hiện slug trùng trước khi ghi:

```bash
node --require ./scripts/no-server-only.cjs --import tsx scripts/import-demo-guides.ts docs/demo-guides/{travel,consumer,consumer-extra,diy}.json
```

### Ảnh bìa minh họa

Mỗi bài mẫu có ảnh bìa JPEG riêng tại `public/mau/demo-guides/<slug>.jpg` (900 × 900 px, tối đa 200 KB). Ảnh tạo bằng AI theo chủ đề và ghi rõ **Minh họa AI · AI illustration**, không phải ảnh chụp làng nghề, nghệ nhân hay chứng nhận thật. Nguồn ảnh là bộ minh họa tạo riêng cho CHẠM, không lấy ảnh báo chí hoặc ảnh của xưởng khác. Bộ nạp chỉ ghi ảnh bìa của bài mới, cùng giao dịch với bài đó; nếu thiếu ảnh hợp lệ thì hủy cả lô. Các bài đã có (kể cả bài không có ảnh) và bài trùng tên giữ nguyên.

Nạp tự động qua build có dấu giao dịch `demo_guides_20261224_v1`: chỉ chạy một lần sau khi kho minh họa được xác minh. Xóa một bài sau đó không tự khôi phục; lỗi nạp sẽ hoàn tác cả dấu. CLI áp dụng thủ công vẫn cần xác nhận kho đích và có thể chủ động nhập lại bài thiếu.

Lô bổ sung miền Nam `south.json` chỉ gồm ba bài đã kiểm chứng nguồn và ảnh minh họa cùng cấu hình. Build sử dụng dấu riêng `demo_guides_20261224_south_v1`, không thay đổi dấu của 15 bài trước. Cả hai lô tuân thủ `SEED_DEMO_GUIDES`, điều kiện kho demo_4 và mặc định tắt trên Preview. Nếu xóa một bài đã nạp thì các bản build sau không tự phục hồi.
