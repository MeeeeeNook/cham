package vn.cham.ghichip.core;

import java.io.IOException;

/** Mở thẻ giả lập của bài kiểm tra cho bản chạy thử: "424", "213", "215", "khoa" (213 đã khóa). */
public final class DemoChip {
    private final FakeChip c;
    private final FakeNtag n;
    private final int wait;
    /** Còn nằm sát máy hay đã nhấc ra. */
    public volatile boolean on = true;

    public DemoChip(String uid, String kind, int wait) {
        c = kind.equals("424") ? new FakeChip(uid) : null;
        n = c != null ? null : new FakeNtag(uid, kind.equals("215") ? 215 : 213);
        if (kind.equals("khoa")) n.mem[2][2] = (byte) 0xF0;
        this.wait = wait;
    }

    public boolean iso() {
        return c != null;
    }

    public DemoChip tap(int cut) {
        on = true;
        if (c != null) {
            c.retap();
            c.cutAt = cut;
        } else n.retap(cut, false);
        return this;
    }

    public byte[] send(byte[] a) throws IOException {
        if (!on) throw new IOException("đã nhấc");
        android.os.SystemClock.sleep(wait);
        return c != null ? c.send(a) : n.send(a);
    }

    public String url() {
        return n == null ? "" : n.url() + " khóa " + n.closed();
    }
}
