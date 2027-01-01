package vn.cham.ghichip;

import android.app.Activity;
import android.app.PendingIntent;
import android.content.BroadcastReceiver;
import android.content.Context;
import android.content.Intent;
import android.content.IntentFilter;
import android.content.pm.PackageInfo;
import android.content.pm.PackageInstaller;
import android.content.pm.PackageManager;
import android.net.Uri;
import android.os.Build;
import android.provider.Settings;
import java.io.ByteArrayOutputStream;
import java.io.IOException;
import java.io.InputStream;
import java.io.OutputStream;
import java.net.HttpURLConnection;
import java.net.URL;
import java.nio.charset.StandardCharsets;
import java.security.MessageDigest;
import java.security.NoSuchAlgorithmException;
import org.json.JSONException;
import org.json.JSONObject;
import vn.cham.ghichip.core.Crypto;

/**
 * App tự cập nhật từ web CHẠM: hỏi bản mới, tải về, đối chiếu mã băm rồi nhờ Android cài đè.
 * Android chỉ cho cài đè khi bản mới cùng khóa ký, nên dữ liệu và đăng nhập còn nguyên.
 */
final class Update {
    interface Show {
        /** n từ 0 tới 100 khi đang tải, 101 khi chờ Android cài. */
        void step(int n);

        void failed(String why);
    }

    static final class Info {
        int code, size;
        String name, note, sha, url;
        /** Bản đang dùng quá cũ, không chạy đúng với web nữa. */
        boolean must;
    }

    private static final String DONE = "vn.cham.app.CAI_XONG";
    private final Activity a;
    private final String site;
    private BroadcastReceiver ear;
    private volatile boolean busy;

    Update(Activity a, String site) {
        this.a = a;
        this.site = site;
    }

    static int version(Context c) {
        try {
            PackageInfo p = c.getPackageManager().getPackageInfo(c.getPackageName(), 0);
            return Build.VERSION.SDK_INT >= 28 ? (int) p.getLongVersionCode() : p.versionCode;
        } catch (PackageManager.NameNotFoundException e) {
            return Integer.MAX_VALUE;
        }
    }

    /** Chạy ngoài luồng giao diện. Trả về null khi đang dùng bản mới nhất, hoặc chưa hỏi được. */
    Info look() {
        try {
            HttpURLConnection c = Api.get(site + "/cham-app.json?v=" + version(a), site);
            try (InputStream in = c.getInputStream()) {
                ByteArrayOutputStream b = new ByteArrayOutputStream();
                byte[] buf = new byte[4096];
                for (int n; (n = in.read(buf)) > 0 && b.size() < 20000; ) b.write(buf, 0, n);
                JSONObject o = new JSONObject(new String(b.toByteArray(), StandardCharsets.UTF_8));
                Info i = new Info();
                i.code = o.getInt("code");
                i.size = o.getInt("size");
                i.name = o.getString("name");
                i.note = o.optString("note");
                i.sha = o.getString("sha256");
                // Mã băm nằm trong địa chỉ để bộ nhớ đệm không đưa nhầm bản cũ.
                i.url = site + "/cham-app.apk?v=" + i.sha.substring(0, 12);
                i.must = version(a) < o.optInt("min");
                return i.code > version(a) ? i : null;
            } finally {
                c.disconnect();
            }
        } catch (IOException | JSONException | RuntimeException e) {
            return null;
        }
    }

    boolean allowed() {
        return Build.VERSION.SDK_INT < 26 || a.getPackageManager().canRequestPackageInstalls();
    }

    Intent askAllow() {
        return new Intent(Settings.ACTION_MANAGE_UNKNOWN_APP_SOURCES, Uri.parse("package:" + a.getPackageName()));
    }

    void start(Info i, Show s) {
        if (busy) return;
        busy = true;
        new Thread(() -> {
            PackageInstaller pi = a.getPackageManager().getPackageInstaller();
            int id = -1;
            try {
                for (PackageInstaller.SessionInfo old : pi.getMySessions()) pi.abandonSession(old.getSessionId());
                PackageInstaller.SessionParams p = new PackageInstaller.SessionParams(PackageInstaller.SessionParams.MODE_FULL_INSTALL);
                p.setAppPackageName(a.getPackageName());
                p.setSize(i.size);
                id = pi.createSession(p);
                try (PackageInstaller.Session x = pi.openSession(id)) {
                    load(i, x, s);
                    a.runOnUiThread(() -> s.step(101));
                    listen(s);
                    Intent back = new Intent(DONE).setPackage(a.getPackageName());
                    x.commit(PendingIntent.getBroadcast(a, id, back, PendingIntent.FLAG_UPDATE_CURRENT | (Build.VERSION.SDK_INT >= 31 ? PendingIntent.FLAG_MUTABLE : 0)).getIntentSender());
                }
            } catch (IOException | RuntimeException | NoSuchAlgorithmException e) {
                if (id >= 0) try {
                    pi.abandonSession(id);
                } catch (RuntimeException x) {
                    // phiên cài đã tự đóng
                }
                end(s, e instanceof Broken ? e.getMessage() : "Chưa tải được bản mới. Kiểm tra mạng rồi thử lại.");
            }
        }).start();
    }

    private static final class Broken extends IOException {
        Broken(String m) {
            super(m);
        }
    }

    private void load(Info i, PackageInstaller.Session x, Show s) throws IOException, NoSuchAlgorithmException {
        MessageDigest d = MessageDigest.getInstance("SHA-256");
        HttpURLConnection c = Api.get(i.url, site);
        try (InputStream in = c.getInputStream(); OutputStream o = x.openWrite("cham.apk", 0, i.size)) {
            byte[] buf = new byte[16384];
            int got = 0, told = -1;
            for (int n; (n = in.read(buf)) > 0; ) {
                got += n;
                if (got > i.size) throw new Broken("Tệp tải về không khớp. Thử lại sau ít phút.");
                o.write(buf, 0, n);
                d.update(buf, 0, n);
                int part = (int) (got * 100L / i.size);
                if (part != told) {
                    told = part;
                    a.runOnUiThread(() -> s.step(part));
                }
            }
            if (got != i.size || !Crypto.hex(d.digest()).equalsIgnoreCase(i.sha)) throw new Broken("Tệp tải về không khớp. Thử lại sau ít phút.");
            x.fsync(o);
        } finally {
            c.disconnect();
        }
    }

    private void end(Show s, String why) {
        busy = false;
        a.runOnUiThread(() -> {
            if (!a.isFinishing()) s.failed(why);
        });
    }

    @SuppressWarnings("deprecation")
    private void listen(Show s) {
        stop();
        ear = new BroadcastReceiver() {
            @Override
            public void onReceive(Context c, Intent r) {
                int st = r.getIntExtra(PackageInstaller.EXTRA_STATUS, PackageInstaller.STATUS_FAILURE);
                if (st == PackageInstaller.STATUS_PENDING_USER_ACTION) {
                    Intent ask = r.getParcelableExtra(Intent.EXTRA_INTENT);
                    if (ask != null) a.startActivity(ask);
                    return;
                }
                if (st == PackageInstaller.STATUS_SUCCESS) return;
                end(s, st == PackageInstaller.STATUS_FAILURE_ABORTED ? "" : st == PackageInstaller.STATUS_FAILURE_BLOCKED ? "Máy đang chặn cài app ngoài cửa hàng. Trên Samsung, vào Cài đặt, Bảo mật, tắt Trình chặn tự động rồi thử lại." : st == PackageInstaller.STATUS_FAILURE_STORAGE ? "Máy hết chỗ trống." : "Android chưa cài được bản mới. Tải lại app trên web CHẠM rồi cài đè, không cần gỡ.");
            }
        };
        IntentFilter f = new IntentFilter(DONE);
        if (Build.VERSION.SDK_INT >= 33) a.registerReceiver(ear, f, Context.RECEIVER_NOT_EXPORTED);
        else a.registerReceiver(ear, f);
    }

    void stop() {
        if (ear != null) a.unregisterReceiver(ear);
        ear = null;
    }
}
