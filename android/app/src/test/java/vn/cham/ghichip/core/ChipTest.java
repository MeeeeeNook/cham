package vn.cham.ghichip.core;

import static vn.cham.ghichip.core.Check.assertArrayEquals;
import static vn.cham.ghichip.core.Check.assertEquals;
import static vn.cham.ghichip.core.Check.assertFalse;
import static vn.cham.ghichip.core.Check.assertTrue;
import static vn.cham.ghichip.core.Check.fail;
import static vn.cham.ghichip.core.Crypto.hex;

import java.io.IOException;
import vn.cham.ghichip.core.Check.Test;

public class ChipTest {
    static final String UID = "04B6515ABD2390";
    static final String URL = "https://cham-beta-steel.vercel.app/t?e=" + "0".repeat(32) + "&m=" + "0".repeat(16);

    /** Máy chủ giả: khóa cố định theo số chip, tự kiểm tra chữ ký, nhớ chip nào đã ghi. */
    static final class FakeServer implements ChipWriter.Server {
        boolean written, refuse, offlineAtDone;
        int checks;

        public ChipWriter.Plan open(String uid) {
            ChipWriter.Plan p = new ChipWriter.Plan();
            p.url = URL;
            p.written = written;
            p.app = hex("A0A1A2A3A4A5A6A7A8A9AAABACADAEAF");
            p.meta = hex("B0B1B2B3B4B5B6B7B8B9BABBBCBDBEBF");
            p.file = hex("C0C1C2C3C4C5C6C7C8C9CACBCCCDCECF");
            return p;
        }

        public void check(String uid, String e, String m) throws ChipException {
            checks++;
            if (refuse || !ChipWriter.signed(open(uid), hex(uid), e, m)) throw new ChipException("không khớp");
        }

        public void done(String uid) throws IOException {
            if (offlineAtDone) throw new IOException("mất mạng");
            written = true;
        }
    }

    static String write(FakeChip c, FakeServer s) throws Exception {
        return new ChipWriter(c, s, (n, t) -> {}).run(c.uid);
    }

    static void good(FakeChip c, FakeServer s) {
        ChipWriter.Plan p = s.open(UID);
        assertArrayEquals(p.app, c.keys[0]);
        assertArrayEquals(p.meta, c.keys[1]);
        assertArrayEquals(p.file, c.keys[2]);
        assertEquals("ai cũng đọc, chỉ khóa 0 mới ghi", "00E0", hex(c.settings).substring(2, 6));
        String a = c.tap(), b = c.tap();
        assertFalse(a.equals(b));
        for (String u : new String[] {a, b}) {
            assertTrue(u.startsWith("https://cham-beta-steel.vercel.app/t?e="));
            int e = u.indexOf("?e=") + 3, m = u.indexOf("&m=") + 3;
            assertTrue(ChipWriter.signed(p, c.uid, u.substring(e, e + 32), u.substring(m)));
        }
    }

    @Test
    public void khoaPhienKhopNxp() {
        byte[][] k = Ntag424.sessionKeys(new byte[16], hex("13C5DB8A5930439FC3DEF9A4C675360F"), hex("B9E2FC789B64BF237CCCAA20EC7E6E48"));
        assertEquals("1309C877509E5A215007FF0ED19CA564", hex(k[0]));
        assertEquals("4C6626F5E72EA694202139295C7A7FC7", hex(k[1]));
    }

    @Test
    public void lenhCaiDatKhopNxp() {
        Ntag424 n = new Ntag424(null);
        n.session(hex("1309C877509E5A215007FF0ED19CA564"), hex("4C6626F5E72EA694202139295C7A7FC7"), hex("9D00C4DF"), 1);
        assertEquals("905F0000190261B6D97903566E84C3AE5274467E89EAD799B7C1A0EF7A0400", hex(n.full(0x5F, new byte[] {2}, hex("4000E0C1F121200000430000430000"))));
        n.session(hex("1309C877509E5A215007FF0ED19CA564"), hex("4C6626F5E72EA694202139295C7A7FC7"), hex("9D00C4DF"), 2);
        assertEquals("57BFF87B1241E93D", hex(n.replyMac()));
    }

    @Test
    public void lenhDoiKhoaKhopNxp() {
        byte[] enc = hex("4CF3CB41A22583A61E89B158D252FC53"), mac = hex("5529860B2FC5FB6154B7F28361D30BF9"), ti = hex("7614281A");
        Ntag424 n = new Ntag424(null);
        n.session(enc, mac, ti, 2);
        byte[] two = hex("F3847D627727ED3BC9C4CC050489B966");
        assertEquals("789DFADC", hex(Crypto.crc(two)));
        assertEquals("90C4000029022CF362B7BF4311FF3BE1DAA295E8C68DE09050560D19B9E16C2393AE9CD1FAC75D0CE20BCD1D06E600", hex(n.full(0xC4, new byte[] {2}, Ntag424.keyData(2, new byte[16], two, 1))));
        n.session(enc, mac, ti, 3);
        assertEquals("90C400002900C0EB4DEEFEDDF0B513A03A95A75491818580503190D4D05053FF75668A01D6FDA6610234BDED643200", hex(n.full(0xC4, new byte[] {0}, Ntag424.keyData(0, new byte[16], hex("5004BF991F408672B1EF00F08F9E8647"), 1))));
    }

    @Test
    public void cmacKhopRfc4493() {
        byte[] k = hex("2b7e151628aed2a6abf7158809cf4f3c");
        assertEquals("BB1D6929E95937287FA37D129B756746", hex(Crypto.cmac(k, new byte[0])));
        assertEquals("070A16B46B4D4144F79BDD9DD04A287C", hex(Crypto.cmac(k, hex("6bc1bee22e409f96e93d7e117393172a"))));
        assertEquals("DFA66747DE9AE63030CA32611497C827", hex(Crypto.cmac(k, hex("6bc1bee22e409f96e93d7e117393172aae2d8a571e03ac9c9eb76fac45af8e5130c81c46a35ce411"))));
    }

    @Test
    public void chuKyChamKhopNxp() {
        ChipWriter.Plan p = new ChipWriter.Plan();
        p.meta = p.file = new byte[16];
        assertTrue(ChipWriter.signed(p, hex("04DE5F1EACC040"), "EF963FF7828658A599F3041510671E88", "94EED9EE65337086"));
        assertFalse(ChipWriter.signed(p, hex("04DE5F1EACC040"), "EF963FF7828658A599F3041510671E88", "94EED9EE65337087"));
    }

    @Test
    public void ghiChipMoiRoiGhiLai() throws Exception {
        FakeChip c = new FakeChip(UID);
        FakeServer s = new FakeServer();
        assertEquals(UID, write(c, s));
        assertEquals("chip mới không bị thử sai khóa", 0, c.wrongAuth);
        good(c, s);
        c.retap();
        write(c, s);
        good(c, s);
        assertEquals(0, c.wrongAuth);
    }

    /** Nhấc máy ở từng lệnh một, cả trước và sau khi chip kịp làm. Chạm lại phải ghi xong. */
    @Test
    public void nhacMayGiuaChung() throws Exception {
        FakeChip probe = new FakeChip(UID);
        write(probe, new FakeServer());
        int total = probe.sent;
        assertTrue(total > 25);
        for (int again = 0; again < 2; again++) for (int i = 0; i < 60; i++) for (int after = 0; after < 2; after++) {
            FakeChip c = new FakeChip(UID);
            FakeServer s = new FakeServer();
            if (again == 1) {
                write(c, s);
                c.retap();
            }
            c.cutAt = i;
            c.cutAfter = after == 1;
            try {
                write(c, s);
            } catch (IOException e) {
                c.retap();
                write(c, s);
            }
            good(c, s);
        }
    }

    @Test
    public void matMangLucBaoXong() throws Exception {
        FakeChip c = new FakeChip(UID);
        FakeServer s = new FakeServer();
        s.offlineAtDone = true;
        try {
            write(c, s);
            fail();
        } catch (IOException e) {
            c.retap();
        }
        s.offlineAtDone = false;
        write(c, s);
        good(c, s);
    }

    @Test
    public void mayChuKhongChiuThiChuaKhoa() throws Exception {
        FakeChip c = new FakeChip(UID);
        FakeServer s = new FakeServer();
        s.refuse = true;
        try {
            write(c, s);
            fail();
        } catch (ChipException e) {
            assertArrayEquals("khóa chủ còn nguyên", new byte[16], c.keys[0]);
        }
        s.refuse = false;
        c.retap();
        write(c, s);
        good(c, s);
    }

    @Test
    public void chipLa() throws Exception {
        FakeChip c = new FakeChip(UID);
        c.keys[0][3] = 9;
        try {
            write(c, new FakeServer());
            fail();
        } catch (ChipException e) {
            assertTrue(e.getMessage().contains("người khác"));
        }
        FakeChip d = new FakeChip(UID);
        d.keys[2][3] = 9;
        try {
            write(d, new FakeServer());
            fail();
        } catch (ChipException e) {
            assertTrue(e.getMessage().contains("Khóa 2"));
        }
        assertArrayEquals(new byte[16], d.keys[0]);
        try {
            new ChipWriter(a -> new byte[] {0x6A, 0}, new FakeServer(), (n, t) -> {}).run(hex("04A1B2C3"));
            fail();
        } catch (ChipException e) {
            assertTrue(e.getMessage().contains("không phải"));
        }
    }

    @Test
    public void diaChiSaiThiKhongGhi() throws Exception {
        for (String u : new String[] {"http://x.vn/t?e=" + "0".repeat(32) + "&m=" + "0".repeat(16), "https://x.vn/t", null}) {
            try {
                byte[] f = ChipWriter.ndef(u);
                ChipWriter.offset(u, "?e=", 32);
                fail();
            } catch (ChipException e) {
                // đúng
            }
        }
    }
}
