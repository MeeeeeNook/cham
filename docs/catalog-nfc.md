# Nhãn NFC trong danh mục

Bộ lọc `/san-pham?nfc=1` chỉ chọn sản phẩm đang công khai có hồ sơ tem NFC **không phải tem ảo**, đang bật, gắn vào hộ chiếu đang hoạt động của đúng sản phẩm và đúng xưởng. Xưởng minh họa không được tính vào bộ lọc này, kể cả khi dữ liệu QA dùng cờ non-virtual. Quản trị viên vẫn kiểm tra được hồ sơ tem trong khu quản lý NFC; đó không phải bằng chứng đã chạy thử phần cứng.

Bộ lọc `/san-pham?nfc=demo` chọn tem **mô phỏng** đang bật, gắn đúng vào hộ chiếu đang hoạt động của sản phẩm công khai. Nhãn trên thẻ danh mục và trang sản phẩm phân biệt rõ hai loại, không nói rằng chip hoặc hiện vật đã được kiểm chứng. Nếu loại nào còn hoạt động thì mới hiện nhãn loại đó. QR chỉ hiện khi còn hộ chiếu đang hoạt động; không mời nhận/sang tên hồ sơ không còn hoặc chưa có.

Tem mô phỏng dùng thử công khai chỉ được lấy từ xưởng minh họa, sản phẩm đang công khai, cùng điều kiện liên kết và trạng thái. Nếu không còn mẫu đủ điều kiện, trang mẫu vẫn có phần giải thích nhưng không có nút chạm thử; các trang sản phẩm đưa người xem đến giải thích thay vì link thử không dùng được. Không thay đổi chữ ký, MAC, khóa, cơ chế chống phát lại hay quy trình xác thực.

## Local QA

On a fresh disposable localhost PostgreSQL database named `cham_nfc_catalog_test`, migrate and seed villages with all demo import flags disabled. Then run:

```sh
node --require ./scripts/no-server-only.cjs --import tsx tests/catalog-nfc.integration.ts
npm run build
# Start the built app locally; use the same test DB.
BASE=http://127.0.0.1:3137 NFC_TEST_DB=postgresql://localhost:5472/cham_nfc_catalog_test node tests/catalog-nfc.e2e.mjs
```

Fixtures distinguish enabled registered non-virtual, disabled, recalled, virtual, QR-only, no passport, mismatched workshop, hidden product, mixed dual-tag product, demo non-virtual, demo virtual, and suspended workshop. No physical chips, real workshop accounts, production data, or external NFC service are used.
