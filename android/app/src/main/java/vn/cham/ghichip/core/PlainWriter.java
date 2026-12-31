package vn.cham.ghichip.core;

import static vn.cham.ghichip.core.Crypto.cat;
import static vn.cham.ghichip.core.Crypto.hex;

import java.io.IOException;
import java.nio.charset.StandardCharsets;
import java.util.Arrays;

/**
 * Ghi thẻ thường NTAG213, 215, 216: đường dẫn của một món, rồi mật khẩu chống người lạ ghi đè.
 * Loại này không có chữ ký, ai cũng chép được đường dẫn, nên không dùng để chứng minh hàng thật.
 * Mật khẩu tính ra từ số thẻ ở máy chủ, nên áp lại lúc nào app cũng ghi tiếp hoặc ghi lại được.
 */
public final class PlainWriter {
    /** Không phải NTAG21x. Vẫn có thể ghi theo cách chung của Android, chỉ là không đặt được mật khẩu. */
    public static final class NotNtag extends ChipException {
        public NotNtag() {
            super("Thẻ này không thuộc loại NTAG213, 215 hay 216.");
        }
    }

    public static final class Plan {
        public String url;
        public byte[] pwd, pack;
    }

    public interface Server {
        Plan plain(String uid) throws ChipException;

        void plainDone(String uid) throws ChipException;
    }

    public static final int STEPS = 5;

    private final Ntag424.Link link;
    private final Server server;
    private final ChipWriter.Progress progress;
    private final boolean guard;

    /** guard = false thì chỉ ghi đường dẫn, dùng cho thẻ nhái không nhận mật khẩu. */
    public PlainWriter(Ntag424.Link link, Server server, ChipWriter.Progress progress, boolean guard) {
        this.link = link;
        this.server = server;
        this.progress = progress;
        this.guard = guard;
    }

    /** Trả về true nếu thẻ đã có mật khẩu, false nếu chỉ ghi được đường dẫn. */
    public boolean run(byte[] tagId) throws IOException, ChipException {
        progress.step(1, "Đọc thẻ");
        byte[] v = link.send(new byte[] {0x60});
        // 00, hãng, họ thẻ 04, loại 02, bản, phụ, dung lượng, giao thức
        if (v == null || v.length != 8 || v[2] != 4 || v[3] != 2) throw new NotNtag();
        int cfg = v[6] == 0x0F ? 0x29 : v[6] == 0x11 ? 0x83 : v[6] == 0x13 ? 0xE3 : -1;
        if (cfg < 0) throw new NotNtag();
        int last = cfg - 2, room = (last - 3) * 4;
        byte[] head = read(0), conf = read(cfg), locks = read(cfg - 1);
        if ((head[10] & 0xF0) != 0 || head[11] != 0 || locks[0] != 0 || locks[1] != 0) throw new ChipException("Thẻ này đã bị khóa vĩnh viễn nên không ghi được nữa. Dùng thẻ khác.");

        progress.step(2, "Lấy đường dẫn");
        Plan p = server.plain(hex(tagId));

        progress.step(3, "Ghi đường dẫn");
        boolean closed = (conf[3] & 0xFF) <= last;
        if (closed && !auth(p)) throw new ChipException("Thẻ này đã bị người khác đặt mật khẩu nên không ghi được. Dùng thẻ khác.");
        if (head[12] == 0) write(3, new byte[] {(byte) 0xE1, 0x10, (byte) (room / 8), 0});
        else if (head[12] != (byte) 0xE1) throw new ChipException("Thẻ này đã dùng cho việc khác nên không ghi đường dẫn được. Dùng thẻ khác.");
        // Thẻ xuất xưởng có 5 byte mô tả vùng khóa đứng trước, giữ nguyên cho đúng chuẩn.
        byte[] keep = head(p.url, read(4)), full = cat(keep, tlv(p.url));
        if (full.length > room) throw new ChipException("Đường dẫn dài quá, thẻ không chứa hết.");
        full = Arrays.copyOf(full, (full.length + 3) / 4 * 4);
        // Ghi độ dài bằng 0 trước, xong hết mới ghi độ dài thật: nhấc máy giữa chừng thì thẻ trống chứ không hỏng.
        int at = keep.length + 1;
        byte[] first = Arrays.copyOfRange(full, at / 4 * 4, at / 4 * 4 + 4), zero = first.clone();
        zero[at % 4] = 0;
        write(4 + at / 4, zero);
        for (int i = 0; i < full.length / 4; i++) if (i != at / 4) write(4 + i, Arrays.copyOfRange(full, i * 4, i * 4 + 4));
        write(4 + at / 4, first);

        progress.step(4, "Đọc lại để kiểm tra");
        for (int i = 0; i < full.length; i += 16) {
            byte[] got = read(4 + i / 4);
            for (int j = 0; j < 16 && i + j < full.length; j++) if (got[j] != full[i + j]) throw new ChipException("Đọc lại đường dẫn thấy sai. Áp lại để ghi lại.");
        }

        progress.step(5, "Đặt mật khẩu");
        // CFGLCK bật thì phần cài đặt không đổi được nữa.
        boolean locked = closed || guard && (conf[4] & 0x40) == 0 && protect(cfg, conf, p);
        server.plainDone(hex(tagId));
        return locked;
    }

    /** Thử mật khẩu trước, đúng rồi mới bật khóa ghi, nên không bao giờ tự nhốt mình ở ngoài. */
    private boolean protect(int cfg, byte[] conf, Plan p) throws IOException, ChipException {
        try {
            write(cfg + 3, new byte[] {p.pack[0], p.pack[1], 0, 0});
            write(cfg + 2, p.pwd);
        } catch (Refused e) {
            return false;
        }
        if (!auth(p)) return false;
        try {
            write(cfg, new byte[] {conf[0], conf[1], conf[2], 4});
        } catch (Refused e) {
            return false;
        }
        return true;
    }

    private boolean auth(Plan p) throws IOException {
        byte[] r = link.send(cat(new byte[] {0x1B}, p.pwd));
        return r != null && r.length == 2 && Arrays.equals(r, p.pack);
    }

    private byte[] read(int page) throws IOException, ChipException {
        byte[] r = link.send(new byte[] {0x30, (byte) page});
        if (r == null || r.length < 16) throw new ChipException("Thẻ không cho đọc. Dùng thẻ khác.");
        return r;
    }

    private static final class Refused extends ChipException {
        Refused() {
            super("Thẻ không nhận dữ liệu. Áp lại, nếu vẫn vậy thì dùng thẻ khác.");
        }
    }

    private void write(int page, byte[] four) throws IOException, ChipException {
        byte[] r = link.send(cat(new byte[] {(byte) 0xA2, (byte) page}, four));
        if (r == null || r.length != 1 || (r[0] & 0x0F) != 0x0A) throw new Refused();
    }

    private static byte[] head(String url, byte[] now) {
        return now[0] == 1 && now[1] == 3 ? Arrays.copyOf(now, 5) : new byte[0];
    }

    /** 03, độ dài, bản ghi đường dẫn (04 nghĩa là https://), FE báo hết. */
    static byte[] tlv(String url) throws ChipException {
        if (url == null || !url.startsWith("https://")) throw new ChipException("Địa chỉ web máy chủ gửi về chưa đúng.");
        byte[] s = url.substring(8).getBytes(StandardCharsets.US_ASCII);
        if (s.length > 240) throw new ChipException("Đường dẫn dài quá, thẻ không chứa hết.");
        return cat(new byte[] {3, (byte) (s.length + 5), (byte) 0xD1, 1, (byte) (s.length + 1), 0x55, 4}, s, new byte[] {(byte) 0xFE});
    }
}
