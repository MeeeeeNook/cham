package vn.cham.ghichip.core;

import static vn.cham.ghichip.core.Check.assertArrayEquals;
import static vn.cham.ghichip.core.Check.assertEquals;
import static vn.cham.ghichip.core.Check.assertFalse;
import static vn.cham.ghichip.core.Check.assertTrue;
import static vn.cham.ghichip.core.Check.fail;
import static vn.cham.ghichip.core.Crypto.hex;

import java.io.IOException;
import vn.cham.ghichip.core.Check.Test;

public class PlainTest {
    static final String UID = "1D5A3B7C0F1080";

    static final class S implements PlainWriter.Server {
        String url = "https://cham-beta-steel.vercel.app/p/ABCDE23456?c=1";
        String pwd = "A1B2C3D4";
        int done;

        public PlainWriter.Plan plain(String uid) {
            assertEquals(UID, uid);
            PlainWriter.Plan p = new PlainWriter.Plan();
            p.url = url;
            p.pwd = hex(pwd);
            p.pack = hex("5566");
            return p;
        }

        public void plainDone(String uid) {
            done++;
        }
    }

    static boolean write(FakeNtag t, S s) throws IOException, ChipException {
        return new PlainWriter(t, s, (n, x) -> {}, true).run(t.uid);
    }

    @Test
    public void ghiCaBaLoai() throws Exception {
        for (int kind : new int[] {213, 215, 216}) {
            FakeNtag t = new FakeNtag(UID, kind);
            S s = new S();
            assertTrue(write(t, s));
            assertEquals(s.url, t.url());
            assertTrue(t.closed());
            assertEquals(1, s.done);
            assertArrayEquals("khóa ghi, ai cũng đọc được", hex("00050000"), t.mem[t.cfg + 1]);
            assertArrayEquals("giữ nguyên phần đầu cài đặt", hex("04000004"), t.mem[t.cfg]);
            // người lạ ghi đè thì bị từ chối
            assertArrayEquals(new byte[] {0}, t.retap(-1, false).send(hex("A20403000000")));
        }
    }

    @Test
    public void ghiLaiSangMonKhac() throws Exception {
        FakeNtag t = new FakeNtag(UID, 213);
        S s = new S();
        write(t, s);
        for (String u : new String[] {"https://cham.vn/p/ZZZZZ99999?c=1", "https://mot-ten-mien-dai-hon-nhieu.example.com/p/ZZZZZ99999?c=1"}) {
            s.url = u;
            t.retap(-1, false);
            assertTrue(write(t, s));
            assertEquals(u, t.url());
        }
    }

    @Test
    public void nhacMayOMoiLenh() throws Exception {
        for (boolean after : new boolean[] {false, true}) {
            for (int cut = 0; ; cut++) {
                FakeNtag t = new FakeNtag(UID, 213);
                S s = new S();
                t.retap(cut, after);
                try {
                    write(t, s);
                    assertTrue(cut > 20);
                    break;
                } catch (IOException e) {
                    assertEquals("chưa xong thì chưa báo xong", 0, s.done);
                    String half = t.url();
                    assertTrue("không để lại link hỏng: " + half, half.isEmpty() || half.equals(s.url));
                }
                t.retap(-1, false);
                assertTrue("áp lại sau khi đứt ở lệnh " + cut, write(t, s));
                assertEquals(s.url, t.url());
                assertTrue(t.closed());
            }
        }
    }

    @Test
    public void nhacMayKhiGhiDe() throws Exception {
        for (int cut = 0; cut < 40; cut++) {
            FakeNtag t = new FakeNtag(UID, 213);
            S s = new S();
            String old = s.url;
            write(t, s);
            s.url = "https://cham.vn/p/ZZZZZ99999?c=1";
            t.retap(cut, true);
            try {
                write(t, s);
            } catch (IOException e) {
                String half = t.url();
                assertTrue("lẫn hai link: " + half, half.isEmpty() || half.equals(old) || half.equals(s.url));
            }
            t.retap(-1, false);
            write(t, s);
            assertEquals(s.url, t.url());
        }
    }

    @Test
    public void matKhauNguoiKhac() throws Exception {
        FakeNtag t = new FakeNtag(UID, 213);
        S s = new S();
        write(t, s);
        s.pwd = "00000001";
        t.retap(-1, false);
        try {
            write(t, s);
            fail();
        } catch (ChipException e) {
            assertTrue(e.getMessage().contains("mật khẩu"));
        }
    }

    @Test
    public void theDaKhoaVinhVien() throws Exception {
        FakeNtag t = new FakeNtag(UID, 213);
        t.mem[2][2] = (byte) 0xF0;
        try {
            write(t, new S());
            fail();
        } catch (ChipException e) {
            assertTrue(e.getMessage().contains("vĩnh viễn"));
        }
    }

    @Test
    public void theNhaiKhongNhanMatKhau() throws Exception {
        FakeNtag t = new FakeNtag(UID, 213);
        t.clone = true;
        S s = new S();
        assertFalse(write(t, s));
        assertEquals(s.url, t.url());
        assertFalse(t.closed());
        assertEquals(1, s.done);
    }

    @Test
    public void khongPhaiNtag() throws Exception {
        for (byte[] v : new byte[][] {{0}, hex("0004030101000B03"), hex("0004040201000B03")}) {
            try {
                new PlainWriter(a -> v, new S(), (n, x) -> {}, true).run(hex(UID));
                fail();
            } catch (PlainWriter.NotNtag e) {
                // đúng
            }
        }
    }

    @Test
    public void nhanDang() throws Exception {
        for (int kind : new int[] {213, 215, 216}) {
            FakeNtag t = new FakeNtag(UID, kind);
            TagInfo i = TagInfo.ntag(t);
            assertEquals("NTAG" + kind, i.name);
            assertEquals(TagInfo.State.BLANK, i.state);
            write(t.retap(-1, false), new S());
            i = TagInfo.ntag(t.retap(-1, false));
            assertEquals(TagInfo.State.GUARDED, i.state);
            assertEquals("ABCDE23456", i.passport());
            t.mem[2][3] = 1;
            assertEquals(TagInfo.State.LOCKED, TagInfo.ntag(t.retap(-1, false)).state);
        }
        FakeNtag o = new FakeNtag(UID, 213);
        new PlainWriter(o, new S(), (n, x) -> {}, false).run(o.uid);
        TagInfo i = TagInfo.ntag(o.retap(-1, false));
        assertEquals(TagInfo.State.LINK, i.state);
        assertEquals("https://cham-beta-steel.vercel.app/p/ABCDE23456?c=1", i.url);
        assertTrue(TagInfo.ntag(a -> new byte[] {0}) == null);
    }

    @Test
    public void nhanDangChip424() throws Exception {
        FakeChip c = new FakeChip(ChipTest.UID);
        TagInfo i = TagInfo.iso(c);
        assertTrue(i.secure);
        assertEquals("NTAG 424 DNA", i.name);
        assertEquals(TagInfo.State.BLANK, i.state);
        c.retap();
        ChipTest.write(c, new ChipTest.FakeServer());
        c.retap();
        i = TagInfo.iso(c);
        assertEquals(TagInfo.State.LINK, i.state);
        assertEquals("", i.passport());
        // Thẻ ngân hàng, thẻ xe: không phải 424, để Android nhìn tiếp xem có chứa được đường dẫn không.
        assertTrue(TagInfo.iso(a -> hex("6A82")) == null);
        assertTrue(i.risk().startsWith("Chống giả"));
        assertTrue(new TagInfo("MIFARE Classic", false, TagInfo.State.BLANK, "").risk().contains("iPhone"));
    }
}
