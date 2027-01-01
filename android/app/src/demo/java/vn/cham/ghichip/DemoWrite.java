package vn.cham.ghichip;

import android.content.Intent;
import vn.cham.ghichip.core.Crypto;
import vn.cham.ghichip.core.DemoChip;
import vn.cham.ghichip.core.Ntag424;

/** Bản chạy thử trên máy ảo: chip là phần mềm, còn lại y như thật. Không nằm trong bản phát hành. */
public class DemoWrite extends WriteActivity {
    private static DemoChip chip;
    private static String uid;

    @Override
    String home() {
        return "http://localhost:3200";
    }

    @Override
    boolean allowed(String url) {
        return true;
    }

    @Override
    int nfcState() {
        return getIntent().getIntExtra("nfc", 0);
    }

    /** uid, loai (424, 213, 215, khoa), wait (ms mỗi lệnh), cut (nhấc ở lệnh thứ mấy), giu (ms thẻ nằm yên). */
    @Override
    protected void onNewIntent(Intent i) {
        super.onNewIntent(i);
        String u = i.getStringExtra("uid");
        if (u == null) return;
        if (!u.equals(uid)) chip = new DemoChip(uid = u, i.getStringExtra("loai") == null ? "213" : i.getStringExtra("loai"), i.getIntExtra("wait", 60));
        DemoChip c = chip.tap(i.getIntExtra("cut", -1));
        boolean la = "la".equals(i.getStringExtra("loai")) || "bank".equals(i.getStringExtra("loai"));
        int keep = i.getIntExtra("giu", 60000);
        new Thread(() -> {
            android.os.SystemClock.sleep(keep);
            c.on = false;
        }).start();
        new Thread(() -> {
            take(new Card() {
                @Override
                public byte[] id() {
                    return Crypto.hex(u);
                }

                @Override
                public Ntag424.Link iso() {
                    return c.iso() ? c::send : null;
                }

                @Override
                public Ntag424.Link raw() {
                    return la ? null : c::send;
                }

                @Override
                public boolean here() {
                    return c.on;
                }

                @Override
                public boolean common(String url) {
                    return true;
                }

                @Override
                public vn.cham.ghichip.core.TagInfo other() {
                    return "bank".equals(i.getStringExtra("loai")) ? null : new vn.cham.ghichip.core.TagInfo("MIFARE Classic", false, vn.cham.ghichip.core.TagInfo.State.BLANK, "");
                }
            });
            android.util.Log.i("chamdemo", c.url());
        }).start();
    }
}
