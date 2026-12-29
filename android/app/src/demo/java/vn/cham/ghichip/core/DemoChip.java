package vn.cham.ghichip.core;

/** Mở chip giả lập của bài kiểm tra cho bản chạy thử. */
public final class DemoChip implements Ntag424.Link {
    private final FakeChip c;
    private final int wait;

    public DemoChip(String uid, int wait) {
        c = new FakeChip(uid);
        this.wait = wait;
    }

    public DemoChip tap(int cut) {
        c.retap();
        c.cutAt = cut;
        return this;
    }

    /** Đường dẫn chip sinh ra ở lần chạm kế tiếp, như khi người mua chạm điện thoại. */
    public String live() throws Exception {
        Ntag424 n = new Ntag424(tap(-1));
        n.selectApp();
        n.selectNdef();
        byte[] h = n.readNdef(2);
        n.selectApp();
        n.selectNdef();
        byte[] b = n.readNdef(2 + (h[1] & 255));
        return "https://" + new String(b, 7, b.length - 7, "US-ASCII");
    }

    @Override
    public byte[] send(byte[] a) throws java.io.IOException {
        android.os.SystemClock.sleep(wait);
        return c.send(a);
    }
}
