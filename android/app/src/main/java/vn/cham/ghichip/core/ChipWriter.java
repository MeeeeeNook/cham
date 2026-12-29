package vn.cham.ghichip.core;

import static vn.cham.ghichip.core.Crypto.cat;
import static vn.cham.ghichip.core.Crypto.hex;
import static vn.cham.ghichip.core.Crypto.le;

import java.io.IOException;
import java.nio.charset.StandardCharsets;
import java.util.Arrays;

/**
 * Trọn một lần ghi chip. Nhấc máy ra ở bước nào thì chạm lại cũng làm tiếp được, vì:
 * khóa số 0 (khóa chủ của chip) đổi sau cùng, khi máy chủ đã xác nhận chữ ký đúng;
 * mọi khóa mới đều do máy chủ tính ra từ số chip nên không bao giờ thất lạc.
 */
public final class ChipWriter {
    public static final class Plan {
        public String url;
        public boolean written;
        public byte[] app, meta, file;
    }

    public interface Server {
        Plan open(String uid) throws IOException, ChipException;

        void check(String uid, String e, String m) throws IOException, ChipException;

        void done(String uid) throws IOException, ChipException;
    }

    public interface Progress {
        void step(int no, String text);
    }

    public static final int STEPS = 6;
    private static final byte[] ZERO = new byte[16];
    private static final int VERSION = 1;
    /** Tắt chữ ký, ai cũng ghi được: trạng thái xuất xưởng của tệp NDEF, chỉ dùng trong lúc ghi. */
    private static final byte[] OPEN = hex("00E0EE");

    private final Ntag424 chip;
    private final Server server;
    private final Progress progress;

    public ChipWriter(Ntag424.Link link, Server server, Progress progress) {
        this.chip = new Ntag424(link);
        this.server = server;
        this.progress = progress;
    }

    /** Trả về số chip khi mọi thứ đã xong. */
    public String run(byte[] tagId) throws IOException, ChipException {
        progress.step(1, "Đọc số chip");
        if (tagId == null || tagId.length != 7 || tagId[0] != 4) throw new ChipException("Đây không phải chip NTAG 424 DNA.");
        chip.selectApp();
        byte[] v = chip.version();
        if (v.length < 21 || v[0] != 4 || v[1] != 4 || v[3] != 0x30 || v[5] != 0x11) throw new ChipException("Đây không phải chip NTAG 424 DNA.");
        if (!Arrays.equals(Arrays.copyOfRange(v, 14, 21), tagId)) throw new ChipException("Số chip đọc hai lần không giống nhau. Chạm lại từng chip một.");
        String uid = hex(tagId);

        progress.step(2, "Lấy khóa từ máy chủ");
        Plan p = server.open(uid);
        byte[] ndef = ndef(p.url);
        int e = offset(p.url, "?e=", 32), m = offset(p.url, "&m=", 16);

        progress.step(3, "Ghi đường dẫn");
        chip.selectApp();
        boolean mine = p.written ? chip.auth(0, p.app) : !chip.auth(0, ZERO);
        // Trên web ghi một đằng, trong chip một nẻo (lần trước đứt giữa chừng) thì thử khóa còn lại.
        if (p.written ? !mine : mine) {
            if (!chip.auth(0, p.written ? ZERO : p.app)) throw new ChipException("Chip này đã có người khác đặt khóa riêng nên không ghi được. Dùng chip mới.");
            mine = !p.written;
        }
        chip.fileSettings(OPEN);
        chip.selectApp();
        chip.selectNdef();
        chip.writeNdef(ndef);
        if (!Arrays.equals(chip.readNdef(ndef.length), ndef)) throw new ChipException("Đọc lại đường dẫn thấy sai. Chạm lại để ghi lại.");

        progress.step(4, "Nạp khóa riêng của chip");
        byte[] master = mine ? p.app : ZERO;
        master(master);
        setKey(1, p.meta, master, mine);
        setKey(2, p.file, master, mine);
        chip.fileSettings(settings(e, m));

        progress.step(5, "Chạm thử và kiểm tra chữ ký");
        chip.selectApp();
        chip.selectNdef();
        byte[] live = chip.readNdef(ndef.length);
        String picc = ascii(live, e, 32), sign = ascii(live, m, 16);
        if (!sameFrame(live, ndef, e, m) || !signed(p, tagId, picc, sign)) throw new ChipException("Chip chưa tạo đúng chữ ký. Chạm lại để ghi lại.");
        server.check(uid, picc, sign);

        progress.step(6, "Khóa chip");
        if (!mine) {
            chip.selectApp();
            master(ZERO);
            chip.changeKey(0, ZERO, p.app, VERSION);
        }
        chip.selectApp();
        master(p.app);
        server.done(uid);
        return uid;
    }

    private void master(byte[] key) throws IOException, ChipException {
        if (!chip.auth(0, key)) throw new ChipException("Chip không nhận khóa chủ. Chạm lại để thử tiếp.");
    }

    /** Nạp khóa 1 hoặc 2. Lần ghi dở trước đó có thể đã nạp rồi, khi ấy chỉ cần kiểm tra là đúng. */
    private void setKey(int no, byte[] key, byte[] master, boolean maybeSet) throws IOException, ChipException {
        if (maybeSet) {
            if (chip.auth(no, key)) {
                master(master);
                return;
            }
            master(master);
        }
        try {
            chip.changeKey(no, ZERO, key, VERSION);
        } catch (ChipException x) {
            if (x.sw != Ntag424.INTEGRITY || maybeSet) throw x;
            if (!chip.auth(no, key)) throw new ChipException("Khóa " + no + " của chip đã bị người khác đổi nên không ghi được. Dùng chip mới.");
            master(master);
        }
    }

    /** Tệp NDEF: 2 byte độ dài, 5 byte đầu bản ghi (04 nghĩa là https://), rồi tới đường dẫn. */
    static byte[] ndef(String url) throws ChipException {
        if (url == null || !url.startsWith("https://")) throw new ChipException("Địa chỉ web máy chủ gửi về chưa đúng.");
        byte[] s = url.substring(8).getBytes(StandardCharsets.US_ASCII);
        if (s.length > 230) throw new ChipException("Địa chỉ web dài quá, chip không chứa hết.");
        return cat(new byte[] {0, (byte) (s.length + 5), (byte) 0xD1, 1, (byte) (s.length + 1), 0x55, 4}, s);
    }

    /** Vị trí trong tệp, tính cả 7 byte đầu. */
    static int offset(String url, String key, int size) throws ChipException {
        int i = url.indexOf(key), from = i + key.length();
        if (i < 0 || from + size > url.length() || !url.substring(from, from + size).matches("0+")) throw new ChipException("Địa chỉ web máy chủ gửi về chưa đúng.");
        return from - 8 + 7;
    }

    /**
     * Cài đặt sau cùng: ai cũng đọc được, chỉ khóa 0 mới ghi và đổi được.
     * C1: chèn số chip và bộ đếm. FF12: khóa 1 giấu số chip, khóa 2 ký. Chữ ký tính trên chuỗi rỗng nên hai vị trí cuối bằng nhau.
     */
    static byte[] settings(int e, int m) {
        return cat(hex("4000E0C1FF12"), le(e, 3), le(m, 3), le(m, 3));
    }

    private static String ascii(byte[] b, int from, int n) {
        return new String(b, from, n, StandardCharsets.US_ASCII);
    }

    private static boolean sameFrame(byte[] live, byte[] ndef, int e, int m) {
        if (live.length != ndef.length) return false;
        for (int i = 0; i < ndef.length; i++) if (live[i] != ndef[i] && !(i >= e && i < e + 32) && !(i >= m && i < m + 16)) return false;
        return true;
    }

    /** Tính lại chữ ký ngay trên máy, giống cách máy chủ làm mỗi khi có người chạm. */
    static boolean signed(Plan p, byte[] uid, String e, String m) {
        try {
            byte[] d = Crypto.cbc(false, p.meta, new byte[16], hex(e));
            if (d[0] != (byte) 0xC7 || !Arrays.equals(Arrays.copyOfRange(d, 1, 8), uid)) return false;
            byte[] key = Crypto.cmac(p.file, cat(hex("3CC300010080"), Arrays.copyOfRange(d, 1, 11)));
            return Arrays.equals(Crypto.shortMac(key, new byte[0]), hex(m));
        } catch (IllegalArgumentException x) {
            return false;
        }
    }
}
