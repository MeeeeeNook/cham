package vn.cham.ghichip.core;

import java.io.IOException;
import java.nio.charset.StandardCharsets;

/** Nhận dạng một thẻ trước khi ghi: loại gì, đang chứa gì, còn ghi được không. Chỉ đọc, không đổi gì trên thẻ. */
public final class TagInfo {
    public enum State { BLANK, LINK, OTHER, GUARDED, LOCKED }

    public final String name;
    /** Chip chống giả NTAG 424 DNA. */
    public final boolean secure;
    public final State state;
    /** Đường dẫn đang có trên thẻ, rỗng nếu không có. */
    public final String url;

    public TagInfo(String name, boolean secure, State state, String url) {
        this.name = name;
        this.secure = secure;
        this.state = state;
        this.url = url;
    }

    /** Nói ngắn về độ an toàn của từng loại, để người ghi tự cân nhắc. */
    public String risk() {
        if (secure) return "Chống giả. Chép lại không dùng được.";
        if (name.startsWith("NTAG2")) return "Chép lại được. App đặt mật khẩu để không ai ghi đè.";
        if (name.startsWith("MIFARE Classic")) return "Dễ chép, dễ ghi đè. iPhone không đọc được loại này.";
        return "Chép lại được và người khác ghi đè được.";
    }

    /** Thẻ nói chuẩn ISO 14443-4. Trả về null nếu không phải NTAG 424 DNA. */
    public static TagInfo iso(Ntag424.Link link) throws IOException {
        Ntag424 c = new Ntag424(link);
        try {
            c.selectApp();
            byte[] v = c.version();
            if (v.length < 21 || v[0] != 4 || v[1] != 4 || v[3] != 0x30 || v[5] != 0x11) throw new ChipException("");
        } catch (ChipException e) {
            return null;
        }
        try {
            c.selectNdef();
            int n = c.readNdef(2)[1] & 0xFF;
            if (n == 0) return new TagInfo("NTAG 424 DNA", true, State.BLANK, "");
            c.selectApp();
            c.selectNdef();
            String u = record(c.readNdef(n + 2), 2);
            return new TagInfo("NTAG 424 DNA", true, u.isEmpty() ? State.OTHER : State.LINK, u);
        } catch (ChipException e) {
            return new TagInfo("NTAG 424 DNA", true, State.OTHER, "");
        }
    }

    /** NTAG213, 215, 216. Trả về null nếu là loại khác. */
    public static TagInfo ntag(Ntag424.Link link) throws IOException {
        byte[] v = link.send(new byte[] {0x60});
        if (v == null || v.length != 8 || v[2] != 4 || v[3] != 2) return null;
        String name = v[6] == 0x0F ? "NTAG213" : v[6] == 0x11 ? "NTAG215" : v[6] == 0x13 ? "NTAG216" : null;
        if (name == null) return null;
        int cfg = v[6] == 0x0F ? 0x29 : v[6] == 0x11 ? 0x83 : 0xE3;
        byte[] head = page(link, 0), locks = page(link, cfg - 1), conf = page(link, cfg);
        byte[] m = new byte[16 * 8];
        for (int i = 0; i < 8; i++) System.arraycopy(page(link, 4 + i * 4), 0, m, i * 16, 16);
        int i = m[0] == 1 && m[1] == 3 ? 5 : 0;
        boolean any = m[i] == 3 && m[i + 1] != 0;
        String url = any ? record(m, i + 2) : "";
        State s = (head[10] & 0xF0) != 0 || head[11] != 0 || locks[0] != 0 || locks[1] != 0 ? State.LOCKED : (conf[3] & 0xFF) <= cfg - 2 ? State.GUARDED : !any ? State.BLANK : url.isEmpty() ? State.OTHER : State.LINK;
        return new TagInfo(name, false, s, url);
    }

    private static byte[] page(Ntag424.Link link, int no) throws IOException {
        byte[] r = link.send(new byte[] {0x30, (byte) no});
        if (r == null || r.length < 16) throw new IOException("đọc trang " + no);
        return r;
    }

    /** Đường dẫn trong bản ghi NDEF đầu tiên, rỗng nếu không phải đường dẫn. */
    static String record(byte[] b, int at) {
        if (b.length < at + 5 || (b[at] & 0x17) != 0x11 || b[at + 1] != 1 || b[at + 3] != 0x55) return "";
        String[] pre = {"", "http://www.", "https://www.", "http://", "https://"};
        int n = (b[at + 2] & 0xFF) - 1, p = b[at + 4];
        if (p < 0 || p >= pre.length || n < 0) return "";
        return pre[p] + new String(b, at + 5, Math.min(n, b.length - at - 5), StandardCharsets.UTF_8);
    }

    /** Mã 10 ký tự nếu thẻ đang mở một hộ chiếu CHẠM, ngược lại rỗng. */
    public String passport() {
        int i = url.indexOf("/p/");
        String c = i < 0 ? "" : url.substring(i + 3).split("[?#/]")[0];
        return c.matches("[0-9A-Z]{10}") ? c : "";
    }
}
