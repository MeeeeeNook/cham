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

    /** Máy ảo chỉ có WebView cũ, vẫn mở để xem khung app. */
    @Override
    boolean old() {
        return false;
    }

    @Override
    Class<? extends WriteActivity> writer() {
        return DemoWrite.class;
    }
}
