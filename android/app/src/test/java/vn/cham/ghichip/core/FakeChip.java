package vn.cham.ghichip.core;

import static vn.cham.ghichip.core.Crypto.cat;
import static vn.cham.ghichip.core.Crypto.hex;
import static vn.cham.ghichip.core.Crypto.le;

import java.io.IOException;
import java.util.Arrays;

/** Chip NTAG 424 DNA giả lập, làm theo tài liệu AN12196. Có thể rút ra ở lệnh bất kỳ, trước hoặc sau khi chip kịp thực hiện. */
final class FakeChip implements Ntag424.Link {
    final byte[] uid;
    final byte[][] keys = new byte[5][16];
    byte[] file = new byte[256];
    byte[] settings = hex("00E0EE");
    int reads, sent, cutAt = -1, wrongAuth;
    boolean cutAfter;

    private boolean app, ef;
    private int authNo = -1, pending = -1, more, ctr;
    private byte[] rndB, enc, mac, ti;

    FakeChip(String uid) {
        this.uid = hex(uid);
    }

    /** Nhấc ra rồi chạm lại: mất điện nên phiên xác thực mất, còn bộ nhớ giữ nguyên. */
    void retap() {
        app = ef = false;
        authNo = pending = cutAt = -1;
        sent = more = 0;
    }

    @Override
    public byte[] send(byte[] a) throws IOException {
        int n = sent++;
        if (cutAt >= 0 && n > cutAt || n == cutAt && !cutAfter) throw new IOException("Tag was lost");
        byte[] r = run(a);
        if (n == cutAt) throw new IOException("Tag was lost");
        return r;
    }

    private static byte[] sw(int v) {
        return new byte[] {(byte) (v >> 8), (byte) v};
    }

    private byte[] run(byte[] a) {
        String h = hex(a);
        if (h.equals("00A4040C07D276000085010100")) {
            app = true;
            ef = false;
            authNo = pending = -1;
            return sw(0x9000);
        }
        if (h.equals("00A4000C02E104")) {
            ef = app;
            return sw(app ? 0x9000 : 0x6A82);
        }
        if (h.startsWith("00D60000")) {
            if (!ef || authNo >= 0 || (settings[2] & 15) != 0x0E) return sw(0x6982);
            int len = a[4] & 0xff;
            if (a.length != 5 + len) return sw(0x6700);
            System.arraycopy(a, 5, file, 0, len);
            return sw(0x9000);
        }
        if (h.startsWith("00B00000") && a.length == 5) return ef ? cat(read(a[4] & 0xff), sw(0x9000)) : sw(0x6982);
        if ((a[0] & 0xff) != 0x90 || !app) return sw(0x6E00);
        int cmd = a[1] & 0xff, len = a.length > 5 ? a[4] & 0xff : 0;
        if (a.length != (len == 0 ? 5 : 6 + len) || a[a.length - 1] != 0) return sw(0x917E);
        byte[] d = Arrays.copyOfRange(a, 5, 5 + len);
        if (cmd == 0x60) {
            more = 1;
            return cat(hex("04040230001105"), sw(0x91AF));
        }
        if (cmd == 0xAF && more > 0 && len == 0) return more++ == 1 ? cat(hex("04040201021105"), sw(0x91AF)) : cat(uid, hex("CF39D4498013205A"), sw(0x9100));
        if (cmd == 0x71) {
            authNo = -1;
            if (d.length != 2 || d[0] > 4) return sw(0x9140);
            pending = d[0];
            rndB = new byte[16];
            new java.util.Random(sent * 31L + reads).nextBytes(rndB);
            return cat(Crypto.block(keys[pending], rndB), sw(0x91AF));
        }
        if (cmd == 0xAF && pending >= 0) {
            byte[] key = keys[pending], p = Crypto.cbc(false, key, new byte[16], d), ra = Arrays.copyOf(p, 16);
            int no = pending;
            pending = -1;
            if (!Arrays.equals(Arrays.copyOfRange(p, 16, 32), Crypto.rotl(rndB))) {
                wrongAuth++;
                return sw(0x91AE);
            }
            ti = new byte[] {1, 2, 3, (byte) sent};
            // Tính khóa phiên theo cách khác với app: ghép vector bằng hệ số thập lục phân.
            String A = hex(ra), B = hex(rndB);
            StringBuilder x = new StringBuilder();
            for (int i = 4; i < 16; i++) x.append(Integer.toHexString(Character.digit(A.charAt(i), 16) ^ Character.digit(B.charAt(i - 4), 16)));
            String sv = A.substring(0, 4) + x + B.substring(12) + A.substring(16);
            enc = Crypto.cmac(key, hex("A55A00010080" + sv));
            mac = Crypto.cmac(key, hex("5AA500010080" + sv));
            ctr = 0;
            authNo = no;
            return cat(Crypto.cbc(true, key, new byte[16], cat(ti, Crypto.rotl(ra), new byte[12])), sw(0x9100));
        }
        if (cmd == 0x5F || cmd == 0xC4) {
            if (authNo != 0) return sw(0x919D);
            byte[] secret = Arrays.copyOfRange(d, 1, len - 8), m = Arrays.copyOfRange(d, len - 8, len), head = {d[0]};
            if (!Arrays.equals(m, Crypto.shortMac(mac, cat(new byte[] {(byte) cmd}, le(ctr, 2), ti, head, secret)))) return fail(0x911E);
            byte[] p = Crypto.cbc(false, enc, Crypto.block(enc, cat(hex("A55A"), ti, le(ctr, 2), new byte[8])), secret);
            int end = p.length - 1;
            while (p[end] == 0) end--;
            if (p[end] != (byte) 0x80) return fail(0x917E);
            p = Arrays.copyOf(p, end);
            if (cmd == 0x5F) {
                if (d[0] != 2) return fail(0x91F0);
                boolean sdm = (p[0] & 0x40) != 0;
                if (p.length != (sdm ? 15 - 0 : 3)) return fail(0x917E);
                settings = p;
            } else if (d[0] == 0) {
                if (p.length != 17) return fail(0x917E);
                keys[0] = Arrays.copyOf(p, 16);
                authNo = -1;
                return sw(0x9100);
            } else {
                if (p.length != 21) return fail(0x917E);
                byte[] k = Crypto.xor(Arrays.copyOf(p, 16), keys[d[0]]);
                if (!Arrays.equals(Crypto.crc(k), Arrays.copyOfRange(p, 17, 21))) return fail(0x911E);
                keys[d[0]] = k;
            }
            ctr++;
            return cat(Crypto.shortMac(mac, cat(new byte[1], le(ctr, 2), ti)), sw(0x9100));
        }
        return sw(0x911C);
    }

    private byte[] fail(int code) {
        authNo = -1;
        return sw(code);
    }

    private static int at(byte[] s, int i) {
        return (s[i] & 0xff) | (s[i + 1] & 0xff) << 8 | (s[i + 2] & 0xff) << 16;
    }

    /** Đọc tệp như điện thoại của khách: chip chèn số chip đã giấu và chữ ký vào đúng chỗ. */
    byte[] read(int n) {
        byte[] f = file.clone();
        if ((settings[0] & 0x40) != 0 && authNo < 0) {
            int meta = (settings[5] >> 4) & 15, sign = settings[5] & 15;
            reads++;
            byte[] pad = new byte[5];
            Arrays.fill(pad, (byte) 0x5A);
            byte[] e = Crypto.cbc(true, keys[meta], new byte[16], cat(new byte[] {(byte) 0xC7}, uid, le(reads, 3), pad));
            byte[] k = Crypto.cmac(keys[sign], cat(hex("3CC300010080"), uid, le(reads, 3)));
            byte[] m = Crypto.shortMac(k, new byte[0]);
            System.arraycopy(hex(e).getBytes(), 0, f, at(settings, 6), 32);
            System.arraycopy(hex(m).getBytes(), 0, f, at(settings, 12), 16);
        }
        return Arrays.copyOf(f, n);
    }

    String tap() {
        retap();
        run(hex("00A4040C07D276000085010100"));
        run(hex("00A4000C02E104"));
        return "https://" + new String(read((file[1] & 0xff) + 2), 7, (file[1] & 0xff) - 5);
    }
}
