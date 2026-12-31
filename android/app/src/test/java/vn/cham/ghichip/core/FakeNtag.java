package vn.cham.ghichip.core;

import java.io.IOException;
import java.util.Arrays;

/** Thẻ NTAG213/215/216 bằng phần mềm: bộ nhớ theo trang, mật khẩu, khóa ghi, và nhấc máy ở lệnh bất kỳ. */
final class FakeNtag implements Ntag424.Link {
    final byte[] uid;
    final byte[][] mem;
    final int cfg;
    /** Nhấc máy ở lệnh thứ mấy, và thẻ đã kịp làm lệnh đó hay chưa. */
    int cutAt = -1, count;
    boolean cutAfter, clone;
    private boolean in, dead;

    FakeNtag(String uid, int kind) {
        this.uid = Crypto.hex(uid);
        cfg = kind == 213 ? 0x29 : kind == 215 ? 0x83 : 0xE3;
        mem = new byte[cfg + 4][4];
        mem[3] = new byte[] {(byte) 0xE1, 0x10, (byte) (kind == 213 ? 0x12 : kind == 215 ? 0x3E : 0x6D), 0};
        mem[4] = kind == 213 ? new byte[] {1, 3, (byte) 0xA0, 0x0C} : new byte[] {3, 0, (byte) 0xFE, 0};
        if (kind == 213) mem[5] = new byte[] {0x34, 3, 0, (byte) 0xFE};
        mem[cfg - 1][3] = (byte) 0xBD;
        mem[cfg] = new byte[] {4, 0, 0, (byte) 0xFF};
        mem[cfg + 1] = new byte[] {0, 5, 0, 0};
        Arrays.fill(mem[cfg + 2], (byte) 0xFF);
    }

    FakeNtag retap(int cutAt, boolean after) {
        in = dead = false;
        count = 0;
        this.cutAt = cutAt;
        cutAfter = after;
        return this;
    }

    @Override
    public byte[] send(byte[] a) throws IOException {
        boolean cut = count++ == cutAt;
        if (dead || cut && !cutAfter) throw new IOException("rời máy");
        byte[] r = exec(a);
        if (r.length == 1 && r[0] == 0) dead = true; // bị từ chối thì thẻ ngừng trả lời tới lần chạm sau
        if (cut) {
            dead = true;
            throw new IOException("rời máy");
        }
        return r;
    }

    private byte[] exec(byte[] a) {
        byte[] no = {0};
        int page = a.length > 1 ? a[1] & 0xFF : 0;
        switch (a[0] & 0xFF) {
            case 0x60:
                return new byte[] {0, 4, 4, 2, 1, 0, (byte) (cfg == 0x29 ? 0x0F : cfg == 0x83 ? 0x11 : 0x13), 3};
            case 0x30: {
                if (page >= mem.length) return no;
                byte[] o = new byte[16];
                for (int i = 0; i < 4; i++) {
                    int p = (page + i) % mem.length;
                    // hai trang mật khẩu luôn đọc ra số 0
                    if (p < cfg + 2) System.arraycopy(mem[p], 0, o, i * 4, 4);
                }
                return o;
            }
            case 0x1B:
                if (clone || !Arrays.equals(Arrays.copyOfRange(a, 1, 5), mem[cfg + 2])) return no;
                in = true;
                return Arrays.copyOf(mem[cfg + 3], 2);
            case 0xA2: {
                if (a.length != 6 || page < 3 || page >= mem.length || page >= (mem[cfg][3] & 0xFF) && !in) return no;
                if (page >= 4 && page < 8 && (mem[2][2] >> page & 1) != 0) return no;
                byte[] d = Arrays.copyOfRange(a, 2, 6);
                if (page == 3) for (int i = 0; i < 4; i++) d[i] |= mem[3][i];
                mem[page] = d;
                return new byte[] {0x0A};
            }
            default:
                return no;
        }
    }

    /** Điện thoại bất kỳ chạm vào thấy đường dẫn nào. Rỗng nếu thẻ chưa có gì. */
    String url() {
        byte[] b = new byte[(cfg - 5) * 4];
        for (int i = 0; i < cfg - 5; i++) System.arraycopy(mem[4 + i], 0, b, i * 4, 4);
        int i = b[0] == 1 ? 5 : 0;
        if (b[i] != 3 || b[i + 1] == 0) return "";
        int n = b[i + 1] & 0xFF;
        if (b[i + 2] != (byte) 0xD1 || b[i + 5] != 0x55 || b[i + 6] != 4 || b[i + 2 + n] != (byte) 0xFE) return "hỏng";
        return "https://" + new String(b, i + 7, n - 5, java.nio.charset.StandardCharsets.US_ASCII);
    }

    boolean closed() {
        return (mem[cfg][3] & 0xFF) == 4;
    }
}
