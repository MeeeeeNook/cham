package vn.cham.ghichip;

import android.Manifest;
import android.annotation.SuppressLint;
import android.app.Activity;
import android.app.DownloadManager;
import android.content.ActivityNotFoundException;
import android.content.ClipData;
import android.content.ContentValues;
import android.content.Intent;
import android.content.SharedPreferences;
import android.content.pm.PackageManager;
import android.graphics.Bitmap;
import android.graphics.Color;
import android.net.Uri;
import android.nfc.NdefMessage;
import android.nfc.NdefRecord;
import android.nfc.NfcAdapter;
import android.nfc.Tag;
import android.nfc.tech.Ndef;
import android.nfc.tech.NdefFormatable;
import android.os.Build;
import android.os.Bundle;
import android.os.Environment;
import android.print.PrintAttributes;
import android.print.PrintManager;
import android.provider.MediaStore;
import android.util.Base64;
import android.view.Gravity;
import android.view.View;
import android.view.ViewGroup;
import android.webkit.CookieManager;
import android.webkit.JavascriptInterface;
import android.webkit.PermissionRequest;
import android.webkit.RenderProcessGoneDetail;
import android.webkit.URLUtil;
import android.webkit.ValueCallback;
import android.webkit.WebChromeClient;
import android.webkit.WebResourceError;
import android.webkit.WebResourceRequest;
import android.webkit.WebSettings;
import android.webkit.WebView;
import android.webkit.WebViewClient;
import android.widget.FrameLayout;
import android.widget.ImageView;
import android.widget.LinearLayout;
import android.widget.TextView;
import android.widget.Toast;
import java.io.File;
import java.io.FileOutputStream;
import java.io.IOException;
import java.io.OutputStream;
import java.util.regex.Matcher;
import java.util.regex.Pattern;
import org.json.JSONException;
import org.json.JSONObject;
import vn.cham.ghichip.core.Crypto;

/** App CHẠM: khu của xưởng và khu quản trị chạy ngay trong app, phần ghi chip mở màn riêng của máy. */
@SuppressLint("SetJavaScriptEnabled")
public class AppActivity extends Activity implements NfcAdapter.ReaderCallback {
    private static final int FILE = 1, CHIP = 2, CAM_FILE = 3, CAM_PAGE = 4;

    private Look k;
    private SharedPreferences store;
    private FrameLayout root;
    private View strip;
    private WebView web;
    private Backdrop back;
    private LinearLayout cover;
    private NfcAdapter nfc;
    private boolean front;
    private volatile String job = "", link = "";

    private ValueCallback<Uri[]> files;
    private WebChromeClient.FileChooserParams ask;
    private Uri shot;
    private PermissionRequest camera;

    String shopSite() {
        return WriteActivity.SITE;
    }

    String adminSite() {
        return "https://quantri-cham.vercel.app";
    }

    Class<? extends WriteActivity> writer() {
        return WriteActivity.class;
    }

    @Override
    protected void onCreate(Bundle b) {
        super.onCreate(b);
        k = new Look(this);
        store = getSharedPreferences("cham", MODE_PRIVATE);
        nfc = NfcAdapter.getDefaultAdapter(this);
        root = new FrameLayout(this);
        strip = new View(this);
        root.addView(strip, new FrameLayout.LayoutParams(-1, 0));
        web = new WebView(this);
        setUp();
        root.addView(web, new FrameLayout.LayoutParams(-1, -1));
        back = new Backdrop(this, k);
        back.paper(false, -1, 0, false);
        root.addView(back, new FrameLayout.LayoutParams(-1, -1));
        cover = new LinearLayout(this);
        cover.setOrientation(LinearLayout.VERTICAL);
        cover.setClickable(true);
        root.addView(cover, new FrameLayout.LayoutParams(-1, -1));
        Look.insets(root, (l, t, r, d) -> {
            strip.setLayoutParams(new FrameLayout.LayoutParams(-1, t));
            FrameLayout.LayoutParams p = new FrameLayout.LayoutParams(-1, -1);
            p.setMargins(l, t, r, d);
            web.setLayoutParams(p);
            cover.setPadding(k.dp(24) + l, k.dp(20) + t, k.dp(24) + r, k.dp(24) + d);
        });
        root.setBackgroundColor(Color.WHITE);
        setContentView(root);
        String door = store.getString("door", "");
        if (door.isEmpty()) doors();
        else enter(door);
    }

    // ---------- Màn bìa ----------

    private void cover(boolean on) {
        back.setVisibility(on ? View.VISIBLE : View.GONE);
        cover.setVisibility(on ? View.VISIBLE : View.GONE);
        if (on) {
            cover.removeAllViews();
            Look.bars(this, false);
        } else tint();
    }

    private boolean darkTop;

    private void tint() {
        strip.setBackgroundColor(darkTop ? Look.NAVY : Color.WHITE);
        Look.bars(this, !darkTop);
    }

    private void head(String title, String text) {
        View air = new View(this);
        cover.addView(air, new LinearLayout.LayoutParams(1, 0, 1));
        ImageView i = new ImageView(this);
        i.setImageResource(R.drawable.dau);
        cover.addView(i, new LinearLayout.LayoutParams(k.dp(92), k.dp(92)));
        cover.addView(k.text(title, 50, Color.WHITE, k.title), k.at(24, 0));
        cover.addView(k.text(text, 18, Look.MIST, k.body), k.at(8, 0));
    }

    /** Lần đầu mở, hoặc khi bấm đổi khu vực. */
    private void doors() {
        web.loadUrl("about:blank");
        cover(true);
        head("Chạm", "Ghi chip, in tem và quản lý kho hàng thủ công.");
        TextView shop = k.button("Vào xưởng của tôi", Color.WHITE, Look.NAVY, 0), admin = k.button("Quản trị CHẠM", 0, Color.WHITE, 0x8CFFFFFF);
        shop.setOnClickListener(v -> enter("xuong"));
        admin.setOnClickListener(v -> enter("quan-tri"));
        cover.addView(shop, k.at(34, 56));
        cover.addView(admin, k.at(12, 56));
        TextView code = k.link("Ghi chip bằng mã", Color.WHITE, v -> startActivity(new Intent(this, writer())));
        code.setGravity(Gravity.CENTER);
        cover.addView(code, k.at(10, 0));
    }

    /** Trang CHẠM cần nhân trình duyệt từ bản 111. Máy lâu không cập nhật thì nói rõ, đừng để bấm mà không chạy. */
    private boolean old() {
        Matcher m = Pattern.compile("Chrome/(\\d+)").matcher(web.getSettings().getUserAgentString());
        return m.find() && Integer.parseInt(m.group(1)) < 111;
    }

    private void enter(String door) {
        if (old()) {
            cover(true);
            head("Cần cập nhật", "Máy này dùng bản Android System WebView quá cũ nên chưa mở được CHẠM. Cập nhật trên CH Play rồi mở lại app.");
            TextView go = k.button("Mở CH Play", Color.WHITE, Look.NAVY, 0);
            go.setOnClickListener(v -> open(new Intent(Intent.ACTION_VIEW, Uri.parse("https://play.google.com/store/apps/details?id=com.google.android.webview"))));
            cover.addView(go, k.at(30, 56));
            TextView code = k.link("Ghi chip bằng mã", Color.WHITE, v -> startActivity(new Intent(this, writer())));
            code.setGravity(Gravity.CENTER);
            cover.addView(code, k.at(10, 0));
            return;
        }
        store.edit().putString("door", door).apply();
        cover(true);
        head("Chạm", "Đang mở…");
        web.loadUrl(door.equals("quan-tri") ? adminSite() + "/quan-tri" : shopSite() + "/dang-nhap?tiep=/xuong");
    }

    private void offline() {
        cover(true);
        head("Mất mạng", "Không mở được CHẠM. Kiểm tra Wi-Fi hoặc 4G rồi thử lại.");
        TextView again = k.button("Thử lại", Color.WHITE, Look.NAVY, 0);
        again.setOnClickListener(v -> {
            String u = web.getUrl();
            if (u == null || !ours(Uri.parse(u))) enter(store.getString("door", "xuong"));
            else {
                broken = false;
                web.reload();
            }
        });
        cover.addView(again, k.at(30, 56));
        TextView other = k.link("Đổi khu vực", Color.WHITE, v -> doors());
        other.setGravity(Gravity.CENTER);
        cover.addView(other, k.at(10, 0));
    }

    // ---------- Trang web ----------

    private boolean broken;

    private boolean ours(Uri u) {
        String o = u.getScheme() + "://" + u.getEncodedAuthority();
        return o.equals(shopSite()) || o.equals(adminSite());
    }

    private void setUp() {
        WebSettings s = web.getSettings();
        s.setJavaScriptEnabled(true);
        s.setDomStorageEnabled(true);
        s.setMediaPlaybackRequiresUserGesture(false);
        s.setAllowFileAccess(false);
        s.setAllowContentAccess(true);
        s.setMixedContentMode(WebSettings.MIXED_CONTENT_NEVER_ALLOW);
        s.setUserAgentString(s.getUserAgentString() + " ChamApp/2");
        Api.agent = s.getUserAgentString();
        web.setOverScrollMode(View.OVER_SCROLL_NEVER);
        web.addJavascriptInterface(new Bridge(), "ChamApp");
        web.setWebViewClient(new WebViewClient() {
            @Override
            public boolean shouldOverrideUrlLoading(WebView v, WebResourceRequest r) {
                Uri u = r.getUrl();
                if (ours(u)) return false;
                // Trang ngoài, gọi điện, gửi thư: để ứng dụng khác của máy mở.
                String c = String.valueOf(u.getScheme());
                if (r.isForMainFrame() && (c.equals("https") || c.equals("http") || c.equals("tel") || c.equals("mailto") || c.equals("sms") || c.equals("geo"))) open(new Intent(Intent.ACTION_VIEW, u));
                return true;
            }

            @Override
            public void onPageStarted(WebView v, String url, Bitmap i) {
                broken = false;
                job = "";
                listen();
            }

            @Override
            public void onPageCommitVisible(WebView v, String url) {
                if (!broken && ours(Uri.parse(url))) cover(false);
            }

            /** Máy thiếu bộ nhớ nên hệ thống dừng phần trang web: dựng lại màn hình thay vì để app tắt. */
            @Override
            public boolean onRenderProcessGone(WebView v, RenderProcessGoneDetail d) {
                recreate();
                return true;
            }

            @Override
            public void onReceivedError(WebView v, WebResourceRequest r, WebResourceError e) {
                if (!r.isForMainFrame()) return;
                broken = true;
                offline();
            }
        });
        web.setWebChromeClient(new WebChromeClient() {
            @Override
            public boolean onShowFileChooser(WebView v, ValueCallback<Uri[]> cb, FileChooserParams p) {
                if (files != null) files.onReceiveValue(null);
                files = cb;
                ask = p;
                if (checkSelfPermission(Manifest.permission.CAMERA) == PackageManager.PERMISSION_GRANTED) choose();
                else requestPermissions(new String[] {Manifest.permission.CAMERA}, CAM_FILE);
                return true;
            }

            @Override
            public void onPermissionRequest(PermissionRequest r) {
                boolean video = false;
                for (String x : r.getResources()) video |= x.equals(PermissionRequest.RESOURCE_VIDEO_CAPTURE);
                if (!video || !ours(r.getOrigin().buildUpon().path("").build())) {
                    r.deny();
                    return;
                }
                camera = r;
                if (checkSelfPermission(Manifest.permission.CAMERA) == PackageManager.PERMISSION_GRANTED) allow(true);
                else requestPermissions(new String[] {Manifest.permission.CAMERA}, CAM_PAGE);
            }
        });
        web.setDownloadListener((url, agent, disposition, mime, size) -> {
            if (!ours(Uri.parse(url))) return;
            DownloadManager.Request r = new DownloadManager.Request(Uri.parse(url));
            String cookie = CookieManager.getInstance().getCookie(url), name = URLUtil.guessFileName(url, disposition, mime);
            if (cookie != null) r.addRequestHeader("Cookie", cookie);
            r.addRequestHeader("User-Agent", agent);
            r.setTitle(name);
            r.setMimeType(mime);
            r.setNotificationVisibility(DownloadManager.Request.VISIBILITY_VISIBLE_NOTIFY_COMPLETED);
            if (Build.VERSION.SDK_INT >= 29) r.setDestinationInExternalPublicDir(Environment.DIRECTORY_DOWNLOADS, name);
            else r.setDestinationInExternalFilesDir(this, Environment.DIRECTORY_DOWNLOADS, name);
            ((DownloadManager) getSystemService(DOWNLOAD_SERVICE)).enqueue(r);
            toast("Đang tải " + name);
            // Mở app thẳng vào một tệp tải thì trang vẫn trắng, nên bỏ màn bìa.
            cover(false);
        });
    }

    private void allow(boolean yes) {
        if (camera == null) return;
        if (yes) camera.grant(new String[] {PermissionRequest.RESOURCE_VIDEO_CAPTURE});
        else camera.deny();
        camera = null;
    }

    @Override
    public void onRequestPermissionsResult(int code, String[] p, int[] r) {
        boolean yes = r.length > 0 && r[0] == PackageManager.PERMISSION_GRANTED;
        if (code == CAM_FILE) choose();
        else if (code == CAM_PAGE) allow(yes);
    }

    /** Chọn ảnh trong máy, hoặc chụp luôn. */
    private void choose() {
        if (files == null || ask == null) return;
        Intent pick = ask.createIntent();
        if (ask.getMode() == WebChromeClient.FileChooserParams.MODE_OPEN_MULTIPLE) pick.putExtra(Intent.EXTRA_ALLOW_MULTIPLE, true);
        Intent all = Intent.createChooser(pick, "Chọn ảnh");
        shot = null;
        if (Build.VERSION.SDK_INT >= 29 && checkSelfPermission(Manifest.permission.CAMERA) == PackageManager.PERMISSION_GRANTED) {
            ContentValues v = new ContentValues();
            v.put(MediaStore.Images.Media.DISPLAY_NAME, "cham-" + System.currentTimeMillis() + ".jpg");
            v.put(MediaStore.Images.Media.MIME_TYPE, "image/jpeg");
            v.put(MediaStore.Images.Media.RELATIVE_PATH, Environment.DIRECTORY_PICTURES + "/CHAM");
            shot = getContentResolver().insert(MediaStore.Images.Media.EXTERNAL_CONTENT_URI, v);
            if (shot != null) {
                Intent take = new Intent(MediaStore.ACTION_IMAGE_CAPTURE).putExtra(MediaStore.EXTRA_OUTPUT, shot).addFlags(Intent.FLAG_GRANT_WRITE_URI_PERMISSION | Intent.FLAG_GRANT_READ_URI_PERMISSION);
                take.setClipData(ClipData.newRawUri("", shot));
                all.putExtra(Intent.EXTRA_INITIAL_INTENTS, new Intent[] {take});
            }
        }
        try {
            startActivityForResult(all, FILE);
        } catch (ActivityNotFoundException e) {
            picked(null);
        }
    }

    private void picked(Uri[] u) {
        if (files != null) files.onReceiveValue(u);
        files = null;
        ask = null;
    }

    @Override
    protected void onActivityResult(int code, int result, Intent d) {
        if (code == CHIP) web.evaluateJavascript("dispatchEvent(new Event('cham-ghi-xong'))", null);
        if (code != FILE) return;
        Uri[] u = null;
        if (result == RESULT_OK) {
            if (d != null && d.getClipData() != null && d.getClipData().getItemCount() > 0 && (d.getData() == null || d.getClipData().getItemCount() > 1)) {
                u = new Uri[d.getClipData().getItemCount()];
                for (int i = 0; i < u.length; i++) u[i] = d.getClipData().getItemAt(i).getUri();
            } else if (d != null && d.getData() != null) u = new Uri[] {d.getData()};
            else if (shot != null) u = new Uri[] {shot};
        }
        // Không chụp thì xóa chỗ đã giữ trong thư viện ảnh.
        if (shot != null && (u == null || !shot.equals(u[0]))) getContentResolver().delete(shot, null, null);
        shot = null;
        picked(u);
    }

    private void open(Intent i) {
        try {
            startActivity(i);
        } catch (ActivityNotFoundException e) {
            toast("Máy chưa có ứng dụng để mở liên kết này.");
        }
    }

    private void toast(String s) {
        Toast.makeText(this, s, Toast.LENGTH_SHORT).show();
    }

    private WebView sheet;

    /** In bằng một trang mở riêng, vì in thẳng trang đang xem sẽ làm nó bị phóng to sau khi quay lại. */
    private void paper(String title) {
        if (sheet != null) sheet.destroy();
        sheet = new WebView(this);
        sheet.getSettings().setJavaScriptEnabled(true);
        sheet.getSettings().setAllowFileAccess(false);
        sheet.setWebViewClient(new WebViewClient() {
            private boolean sent;

            @Override
            public boolean shouldOverrideUrlLoading(WebView v, WebResourceRequest r) {
                return !ours(r.getUrl());
            }

            @Override
            public void onPageFinished(WebView v, String url) {
                if (sent || isFinishing()) return;
                sent = true;
                ((PrintManager) getSystemService(PRINT_SERVICE)).print(title, v.createPrintDocumentAdapter("Tem CHAM"), new PrintAttributes.Builder().setMediaSize(PrintAttributes.MediaSize.ISO_A4).build());
            }
        });
        CookieManager.getInstance().flush();
        sheet.loadUrl(web.getUrl());
    }

    // ---------- Trang gọi sang máy ----------

    /** Chỉ những việc vô hại hoặc cần người dùng bấm thêm một lần nữa. Không trả dữ liệu nhạy cảm nào cho trang. */
    final class Bridge {
        /** Hàm của cầu nối chạy ngoài luồng giao diện. Chỉ nghe khi trang đang mở là của CHẠM. */
        private void on(Runnable r) {
            runOnUiThread(() -> {
                String u = web.getUrl();
                if (!isFinishing() && u != null && ours(Uri.parse(u))) r.run();
            });
        }

        @JavascriptInterface
        public void bar(boolean dark) {
            on(() -> {
                darkTop = dark;
                if (cover.getVisibility() != View.VISIBLE) tint();
            });
        }

        @JavascriptInterface
        public void door() {
            on(AppActivity.this::doors);
        }

        @JavascriptInterface
        public void write(String json) {
            on(() -> {
                try {
                    JSONObject o = new JSONObject(json);
                    Uri u = Uri.parse(web.getUrl());
                    startActivityForResult(new Intent(AppActivity.this, writer()).putExtra("code", o.getString("code")).putExtra("product", o.optString("product")).putExtra("passport", o.optString("passport")).putExtra("site", u.getScheme() + "://" + u.getEncodedAuthority()), CHIP);
                } catch (JSONException e) {
                    toast("Không mở được phần ghi chip.");
                }
            });
        }

        @JavascriptInterface
        public void print(String title) {
            on(() -> paper(title.isEmpty() ? "Tem CHAM" : title));
        }

        @JavascriptInterface
        public void share(String title, String text) {
            on(() -> open(Intent.createChooser(new Intent(Intent.ACTION_SEND).setType("text/plain").putExtra(Intent.EXTRA_SUBJECT, title).putExtra(Intent.EXTRA_TEXT, text), title)));
        }

        @JavascriptInterface
        public void shareFile(String name, String mime, String b64) {
            if (b64.length() > 20000000 || !"image/png".equals(mime)) return;
            byte[] b = Base64.decode(b64, Base64.DEFAULT);
            String safe = name.replaceAll("[^A-Za-z0-9._-]", "_");
            on(() -> {
                try {
                    Uri u = keep(safe, mime, b);
                    Intent i = new Intent(Intent.ACTION_SEND).setType(mime).putExtra(Intent.EXTRA_STREAM, u).addFlags(Intent.FLAG_GRANT_READ_URI_PERMISSION);
                    i.setClipData(ClipData.newRawUri("", u));
                    if (Build.VERSION.SDK_INT >= 29) toast("Đã lưu ảnh tem vào thư viện, mục CHAM.");
                    open(Intent.createChooser(i, "Gửi ảnh tem"));
                } catch (IOException e) {
                    toast("Chưa lưu được ảnh. Kiểm tra bộ nhớ máy.");
                }
            });
        }

        /** Đọc hoặc ghi thẻ NFC cho trang. Trả về câu báo lỗi, rỗng là được. */
        @JavascriptInterface
        public String nfc(String kind, String data) {
            if (kind.isEmpty()) {
                job = "";
                on(AppActivity.this::listen);
                return "";
            }
            if (nfc == null) return "Máy này không có NFC.";
            if (!nfc.isEnabled()) return "NFC đang tắt.";
            if (kind.equals("ghi") && !data.startsWith("https://") && !data.startsWith("http://")) return "Đường dẫn chưa đúng.";
            link = data;
            job = kind;
            on(AppActivity.this::listen);
            return "";
        }
    }

    /** Android 10 trở lên cất vào thư viện ảnh. Máy cũ hơn thì chỉ để tạm trong app cho việc chia sẻ. */
    private Uri keep(String name, String mime, byte[] b) throws IOException {
        if (Build.VERSION.SDK_INT < 29) {
            File f = new File(getCacheDir(), Tep.DIR + "/" + name);
            if (!f.getParentFile().isDirectory() && !f.getParentFile().mkdirs()) throw new IOException();
            try (OutputStream o = new FileOutputStream(f)) {
                o.write(b);
            }
            return Tep.uri(this, name);
        }
        ContentValues v = new ContentValues();
        v.put(MediaStore.Images.Media.DISPLAY_NAME, name);
        v.put(MediaStore.Images.Media.MIME_TYPE, mime);
        v.put(MediaStore.Images.Media.RELATIVE_PATH, Environment.DIRECTORY_PICTURES + "/CHAM");
        Uri u = getContentResolver().insert(MediaStore.Images.Media.EXTERNAL_CONTENT_URI, v);
        if (u == null) throw new IOException();
        try (OutputStream o = getContentResolver().openOutputStream(u)) {
            o.write(b);
        }
        return u;
    }

    // ---------- NFC cho trang: đọc số chip, ghi thẻ thường ----------

    private void listen() {
        if (nfc == null || !front) return;
        // Lúc trang không cần đọc thẻ thì vẫn giữ quyền, để chạm nhầm chip không bật trình duyệt đè lên app.
        if (nfc.isEnabled()) nfc.enableReaderMode(this, this, NfcAdapter.FLAG_READER_NFC_A | (job.equals("ghi") ? 0 : NfcAdapter.FLAG_READER_SKIP_NDEF_CHECK), null);
    }

    private void tell(String kind, String v) {
        runOnUiThread(() -> web.evaluateJavascript("window.chamNfc&&chamNfc(" + JSONObject.quote(kind) + "," + JSONObject.quote(v) + ")", null));
    }

    @Override
    public void onTagDiscovered(Tag t) {
        String now = job;
        if (now.equals("doc")) tell("uid", Crypto.hex(t.getId()));
        if (!now.equals("ghi")) return;
        NdefMessage m = new NdefMessage(NdefRecord.createUri(link));
        Ndef n = Ndef.get(t);
        NdefFormatable f = NdefFormatable.get(t);
        try {
            if (n != null) {
                n.connect();
                if (!n.isWritable() || n.getMaxSize() < m.getByteArrayLength()) {
                    tell("loi", "Thẻ đã khóa hoặc quá nhỏ.");
                    return;
                }
                n.writeNdefMessage(m);
            } else if (f != null) {
                f.connect();
                f.format(m);
            } else {
                tell("loi", "Thẻ này không ghi được.");
                return;
            }
            job = "";
            tell("ok", "");
        } catch (Exception e) {
            tell("loi", "Thẻ rời máy sớm quá.");
        } finally {
            try {
                if (n != null) n.close();
                if (f != null) f.close();
            } catch (IOException e) {
                // thẻ đã rời máy
            }
        }
    }

    // ---------- Vòng đời ----------

    @Override
    protected void onResume() {
        super.onResume();
        front = true;
        web.onResume();
        listen();
    }

    @Override
    protected void onPause() {
        front = false;
        if (nfc != null) nfc.disableReaderMode(this);
        web.onPause();
        CookieManager.getInstance().flush();
        super.onPause();
    }

    @Override
    protected void onDestroy() {
        if (sheet != null) sheet.destroy();
        root.removeView(web);
        web.destroy();
        super.onDestroy();
    }

    @Override
    @SuppressWarnings("deprecation")
    public void onBackPressed() {
        if (cover.getVisibility() == View.VISIBLE) {
            super.onBackPressed();
            return;
        }
        // Đang mở tờ trượt thì đóng tờ đó trước. Ở trang chính của khu thì ra màn hình chờ, khỏi quay lại màn đăng nhập.
        web.evaluateJavascript("(()=>{const d=document.querySelector('dialog[open]');if(d){d.close();return 1}return /^\\/(quan-tri|dang-nhap|xuong(\\/[^/]+)?)\\/?$/.test(location.pathname)?2:0})()", r -> {
            if ("1".equals(r)) return;
            if ("2".equals(r) || !web.canGoBack()) moveTaskToBack(true);
            else web.goBack();
        });
    }
}
