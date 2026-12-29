package vn.cham.ghichip;

import android.content.Intent;
import vn.cham.ghichip.core.Crypto;
import vn.cham.ghichip.core.DemoChip;

/** Bản chạy thử trên máy ảo: chip là phần mềm, còn lại y như thật. Không nằm trong bản phát hành. */
public class DemoActivity extends MainActivity {
    private static DemoChip chip;
    private static String uid;

    @Override
    String site() {
        return "http://10.0.2.2:3200";
    }

    @Override
    boolean allowed(String url) {
        return true;
    }

    @Override
    int nfcState() {
        return getIntent().getIntExtra("nfc", 0);
    }

    @Override
    protected void onNewIntent(Intent i) {
        super.onNewIntent(i);
        String u = i.getStringExtra("uid");
        if (u == null) return;
        if (!u.equals(uid)) chip = new DemoChip(uid = u, i.getIntExtra("wait", 60));
        new Thread(() -> {
            write(chip.tap(i.getIntExtra("cut", -1)), Crypto.hex(u));
            try {
                android.util.Log.i("chamdemo", chip.live());
            } catch (Exception e) {
                android.util.Log.i("chamdemo", "" + e);
            }
        }).start();
    }
}
