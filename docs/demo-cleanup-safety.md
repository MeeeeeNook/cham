# Dọn dữ liệu minh họa an toàn

Trang **Quản trị → Cài đặt → Dữ liệu minh họa** hiển thị phạm vi hiện tại trước khi xóa. Không còn giả định cố định 5 xưởng / 22 món / 3 tài khoản. Bản xem trước chỉ đọc dữ liệu, gồm số lượng theo loại và tên mục minh họa; không có email, mã sở hữu, token đường dẫn, phiên, nội dung hỏi đáp hay tên người dùng liên quan đến khối chặn.

- Các xưởng và tài khoản được đánh dấu minh họa là nguồn phân loại; không đoán dựa vào chữ “demo” trong tên. Bài cộng đồng từ tài khoản minh họa bị nhận diện kể cả khi quên gắn cờ. Tất cả bài độc lập với xưởng của tài khoản biên tập được xác minh theo email, tên, trạng thái khóa, quyền, cờ khách và cờ minh họa được bảo toàn, kể cả 24 bài hiện mang nhãn demo. Tài khoản biên tập chỉ được giữ khi còn bài như vậy; giữ nguyên nhãn demo và ảnh. Bài biên tập không gắn tác giả/xưởng và không phải demo cũng được giữ. Không miễn trừ bài tùy ý của tài khoản demo khác. Không làm sống lại dữ liệu đã xóa qua marker nhập tự động; tạo mẫu lại thủ công không ghi đè bài biên tập đã tồn tại. Dấu `demo_original_editorials_v1` cho nhóm bài gốc cũng được giữ: không phục hồi bài biên tập đã xóa và không tạo lại ảnh của bài còn lại.
- Nếu có sở hữu/hành trình hộ chiếu từ người thật, góp ý, theo dõi, món đã lưu, bộ sưu tập, đơn hàng, đánh giá, chip thật, thanh toán, liên kết hồ sơ sai phạm vi hoặc hỏi đáp của khách thật/chưa rõ: **chặn toàn bộ thao tác**, không tự chuyển chủ, không xóa dữ liệu của khách. Email phản hồi khách luôn chặn xóa. Dữ liệu hỏi đáp cũ trước khi có tác giả chỉ được nhận diện nếu khớp đầy đủ mẫu gốc (nội dung, người hỏi, trả lời, xưởng, thời điểm tương đối, không trùng).
- Ảnh thuộc tài khoản thử chỉ bị gỡ bản ghi nếu không còn tham chiếu trong hồ sơ, sản phẩm, bài viết, lịch sử hộ chiếu hoặc ảnh được dùng chung. Ảnh được giữ lại không mất nội dung khi tài khoản thử bị xóa. Không tự xóa đối tượng ở kho media ngoài.
- Khi nhấn Xóa, máy chủ khóa các bảng liên quan trong một giao dịch ngắn (lock 3 giây, statement 20 giây, thất bại thì rollback), đọc lại phạm vi và khối chặn. Mã kiểm tra bản xem trước thay đổi khi có mục mới hoặc số liệu thay đổi; nếu không khớp yêu cầu tải lại trang, không xóa gì. Sau khi xác nhận đúng và không có khối chặn, chỉ quản trị viên thật đang hoạt động được xóa mục minh họa được liệt kê cùng bản ghi phụ thuộc đã kiểm tra. Nhật ký số lượng được ghi trong cùng giao dịch. Không có thao tác xóa từ xem trước.
- Xóa thực tế không hoàn tác từ giao diện; khuyến nghị sao lưu DB trước khi thực hiện. Các dữ liệu thật hỗn hợp cần xử lý riêng. Nếu sau này cần dừng hiển thị mà vẫn giữ liên kết, hãy xây chức năng lưu trữ/ẩn minh họa có thể khôi phục, tách khỏi xóa vĩnh viễn; **chưa tự động ẩn dữ liệu hiện tại**.

## QA local

Dùng cơ sở dữ liệu PostgreSQL trống **cham_cleanup_test** trên localhost, không dùng URL/khóa production. Nạp dữ liệu hai lần (lần thứ hai nhập các bài biên tập bổ sung):

```sh
export SEED_DEMO=1 SEED_DEMO_EXPANSION=1 SEED_DEMO_GUIDES=1 SEED_DEMO_COMMUNITY=1
npm run db:migrate
npm run db:seed
npm run db:seed
node --require ./scripts/no-server-only.cjs --import tsx tests/demo-cleanup.integration.ts
```

Kiểm tra 20 tài khoản mở rộng và dữ liệu mẫu gốc, 5 hộ chiếu mới cùng sang tên, hỏi đáp, bài cộng đồng quên gắn cờ, bộ sưu tập riêng, tham chiếu ảnh dùng chung, dấu hiệu người dùng thật và bản xem trước cũ. Thử xóa chỉ trong DB mẫu này; dữ liệu thật mô phỏng và bài biên tập phải giữ nguyên. Sau đó chạy toàn bộ E2E trên cơ sở dữ liệu riêng.
