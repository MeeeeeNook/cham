package vn.cham.ghichip;

/** Bản chạy thử trên máy ảo, nối vào web chạy ở máy tính. */
public class DemoApp extends AppActivity {
    @Override
    String shopSite() {
        return "http://localhost:3200";
    }

    @Override
    String adminSite() {
        return "http://localhost:3200";
    }

    @Override
    Class<? extends WriteActivity> writer() {
        return DemoWrite.class;
    }
}
