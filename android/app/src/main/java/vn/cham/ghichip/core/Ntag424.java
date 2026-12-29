package vn.cham.ghichip.core;

import static vn.cham.ghichip.core.Crypto.cat;
import static vn.cham.ghichip.core.Crypto.cbc;
import static vn.cham.ghichip.core.Crypto.hex;
import static vn.cham.ghichip.core.Crypto.le;

import java.io.IOException;
import java.security.SecureRandom;
import java.util.Arrays;

/** Các lệnh của NTAG 424 DNA mà việc ghi chip cần tới. Số mục trong chú thích là của tài liệu AN12196. */
public final class Ntag424 {
    public interface Link {
        byte[] send(byte[] apdu) throws IOException;
    }

    public static final int OK = 0x9100, MORE = 0x91AF, AUTH = 0x91AE, DELAY = 0x91AD, INTEGRITY = 0x911E, DENIED = 0x919D;
    private static final byte[] NONE = {};
    private final Link link;
    private final SecureRandom rnd = new SecureRandom();
    // Phiên làm việc sau khi xác thực
    private byte[] enc, mac, ti;
    private int ctr;

    public Ntag424(Link link) {
        this.link = link;
    }

    /** Dành cho phần thử: đặt sẵn khóa phiên theo số liệu trong tài liệu NXP. */
    void session(byte[] enc, byte[] mac, byte[] ti, int ctr) {
        this.enc = enc;
        this.mac = mac;
        this.ti = ti;
        this.ctr = ctr;
    }

    private static int sw(byte[] r) throws IOException {
        if (r == null || r.length < 2) throw new IOException("Chip không trả lời");
        return (r[r.length - 2] & 0xff) << 8 | (r[r.length - 1] & 0xff);
    }

    private static byte[] body(byte[] r) {
        return Arrays.copyOf(r, r.length - 2);
    }

    private static byte[] wrap(int cmd, byte[] data) {
        byte[] head = {(byte) 0x90, (byte) cmd, 0, 0};
        return data.length == 0 ? cat(head, new byte[1]) : cat(head, new byte[] {(byte) data.length}, data, new byte[1]);
    }

    private byte[] iso(String what, byte[] apdu) throws IOException, ChipException {
        byte[] r = link.send(apdu);
        if (sw(r) != 0x9000) throw new ChipException(what + " không được (mã " + Integer.toHexString(sw(r)) + ").", sw(r));
        return body(r);
    }

    /** Mở ứng dụng NDEF. Lệnh này cũng xóa phiên xác thực đang có. */
    public void selectApp() throws IOException, ChipException {
        enc = null;
        iso("Mở chip", hex("00A4040C07D276000085010100"));
    }

    public void selectNdef() throws IOException, ChipException {
        iso("Mở tệp NDEF", hex("00A4000C02E104"));
    }

    public void writeNdef(byte[] file) throws IOException, ChipException {
        iso("Ghi đường dẫn", cat(hex("00D60000"), new byte[] {(byte) file.length}, file));
    }

    public byte[] readNdef(int length) throws IOException, ChipException {
        return iso("Đọc lại chip", cat(hex("00B00000"), new byte[] {(byte) length}));
    }

    /** Thông tin phần cứng (28 byte trở lên): 7 byte phần cứng, 7 byte phần mềm, rồi tới UID. */
    public byte[] version() throws IOException, ChipException {
        byte[] all = NONE, r = link.send(wrap(0x60, NONE));
        for (int i = 0; sw(r) == MORE && i < 4; i++) {
            all = cat(all, body(r));
            r = link.send(wrap(0xAF, NONE));
        }
        if (sw(r) != OK) throw new ChipException("Đây không phải chip NTAG 424 DNA.", sw(r));
        return cat(all, body(r));
    }

    /** AuthenticateEV2First, mục 5.6. Trả về false khi khóa không đúng. */
    public boolean auth(int keyNo, byte[] key) throws IOException, ChipException {
        enc = null;
        byte[] r = NONE;
        for (int i = 0; i < 40; i++) { // sai khóa nhiều lần thì chip bắt đợi, hỏi lại tới khi nó chịu trả lời
            r = link.send(wrap(0x71, new byte[] {(byte) keyNo, 0}));
            if (sw(r) != DELAY) break;
        }
        if (sw(r) == DELAY) throw new ChipException("Chip đang bắt đợi vì vừa thử sai khóa nhiều lần. Giữ yên và thử lại sau một phút.", DELAY);
        if (sw(r) != MORE || r.length != 18) throw new ChipException("Chip từ chối xác thực (mã " + Integer.toHexString(sw(r)) + ").", sw(r));
        byte[] a = new byte[16], b = cbc(false, key, new byte[16], body(r));
        rnd.nextBytes(a);
        r = link.send(wrap(0xAF, cbc(true, key, new byte[16], cat(a, Crypto.rotl(b)))));
        if (sw(r) == AUTH) return false;
        if (sw(r) != OK || r.length != 34) throw new ChipException("Chip từ chối xác thực (mã " + Integer.toHexString(sw(r)) + ").", sw(r));
        byte[] d = cbc(false, key, new byte[16], body(r));
        if (!Arrays.equals(Arrays.copyOfRange(d, 4, 20), Crypto.rotl(a))) throw new ChipException("Chip trả lời sai lúc xác thực. Có thể không phải chip NXP thật.");
        byte[][] k = sessionKeys(key, a, b);
        session(k[0], k[1], Arrays.copyOf(d, 4), 0);
        return true;
    }

    static byte[][] sessionKeys(byte[] key, byte[] a, byte[] b) {
        byte[] ctx = cat(Arrays.copyOf(a, 2), Crypto.xor(Arrays.copyOfRange(a, 2, 8), Arrays.copyOf(b, 6)), Arrays.copyOfRange(b, 6, 16), Arrays.copyOfRange(a, 8, 16));
        return new byte[][] {Crypto.cmac(key, cat(hex("A55A00010080"), ctx)), Crypto.cmac(key, cat(hex("5AA500010080"), ctx))};
    }

    /** Dựng lệnh mã hóa toàn phần (CommMode.FULL). */
    byte[] full(int cmd, byte[] head, byte[] data) {
        byte[] iv = Crypto.block(enc, cat(hex("A55A"), ti, le(ctr, 2), new byte[8]));
        byte[] secret = cbc(true, enc, iv, Crypto.pad(data));
        byte[] m = Crypto.shortMac(mac, cat(new byte[] {(byte) cmd}, le(ctr, 2), ti, head, secret));
        return wrap(cmd, cat(head, secret, m));
    }

    /** Gửi lệnh mã hóa rồi kiểm tra chữ ký trong câu trả lời của chip. */
    private void sendFull(String what, int cmd, byte[] head, byte[] data, boolean signed) throws IOException, ChipException {
        if (enc == null) throw new IllegalStateException("Chưa xác thực");
        byte[] r = link.send(full(cmd, head, data));
        if (sw(r) != OK) {
            enc = null;
            throw new ChipException(what + " không được (mã " + Integer.toHexString(sw(r)) + ").", sw(r));
        }
        ctr++;
        if (signed && !Arrays.equals(body(r), replyMac())) throw new ChipException(what + ": câu trả lời của chip không khớp chữ ký.");
    }

    byte[] replyMac() {
        return Crypto.shortMac(mac, cat(new byte[1], le(ctr, 2), ti));
    }

    /** ChangeFileSettings cho tệp NDEF, mục 5.9. */
    public void fileSettings(byte[] settings) throws IOException, ChipException {
        sendFull("Cài chế độ chạm", 0x5F, new byte[] {2}, settings, true);
    }

    /** ChangeKey, mục 5.16. Phải đang xác thực bằng khóa 0. */
    public void changeKey(int no, byte[] old, byte[] key, int version) throws IOException, ChipException {
        sendFull("Nạp khóa " + no, 0xC4, new byte[] {(byte) no}, keyData(no, old, key, version), no != 0);
        if (no == 0) enc = null; // đổi khóa đang dùng thì phiên kết thúc
    }

    static byte[] keyData(int no, byte[] old, byte[] key, int version) {
        byte[] v = {(byte) version};
        return no == 0 ? cat(key, v) : cat(Crypto.xor(key, old), v, Crypto.crc(key));
    }
}
