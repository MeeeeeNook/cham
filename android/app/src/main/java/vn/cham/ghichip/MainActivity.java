package vn.cham.ghichip;

import android.app.Activity;
import android.content.Intent;
import android.content.SharedPreferences;
import android.graphics.Color;
import android.nfc.NfcAdapter;
import android.nfc.Tag;
import android.nfc.tech.IsoDep;
import android.os.Build;
import android.os.Bundle;
import android.os.VibrationEffect;
import android.os.Vibrator;
import android.provider.Settings;
import android.text.Editable;
import android.text.InputType;
import android.text.TextWatcher;
import android.view.Gravity;
import android.view.View;
import android.view.ViewGroup;
import android.view.WindowManager;
import android.view.inputmethod.InputMethodManager;
import android.widget.EditText;
import android.widget.FrameLayout;
import android.widget.ImageView;
import android.widget.LinearLayout;
import android.widget.ScrollView;
import android.widget.TextView;
import java.io.IOException;
import java.text.Normalizer;
import java.text.SimpleDateFormat;
import java.util.ArrayList;
import java.util.Date;
import java.util.HashSet;
import java.util.List;
import java.util.Locale;
import java.util.Set;
import java.util.concurrent.atomic.AtomicBoolean;
import org.json.JSONArray;
import org.json.JSONObject;
import vn.cham.ghichip.core.ChipException;
import vn.cham.ghichip.core.ChipWriter;
import vn.cham.ghichip.core.Ntag424;

/** Ba màn: ghép máy, chọn xưởng, áp chip. */
public class MainActivity extends Activity implements NfcAdapter.ReaderCallback {
    private static final String SITE = "https://cham-beta-steel.vercel.app";
    private static final String[] STEPS = {"Đang đọc số chip", "Đang lấy khóa", "Đang ghi đường dẫn", "Đang nạp khóa riêng", "Đang kiểm tra chữ ký", "Đang khóa chip"};
    private static final int PAIR = 0, PICK = 1, WRITE = 2, WAIT = 3;

    private SharedPreferences store;
    private NfcAdapter nfc;
    private Look k;
    private Backdrop back;
    private LinearLayout page;
    private int screen = WAIT;
    private final Set<String> done = new HashSet<>();
    private final List<String> ids = new ArrayList<>(), names = new ArrayList<>();
    private final AtomicBoolean busy = new AtomicBoolean();
    private volatile String workshop = "";
    private volatile boolean front;

    private Dial dial;
    private TextView title, body, top, name, change, count, quit, help;

    @Override
    protected void onCreate(Bundle b) {
        super.onCreate(b);
        getWindow().addFlags(WindowManager.LayoutParams.FLAG_KEEP_SCREEN_ON);
        store = getSharedPreferences("cham", MODE_PRIVATE);
        nfc = NfcAdapter.getDefaultAdapter(this);
        k = new Look(this);
        FrameLayout root = new FrameLayout(this);
        back = new Backdrop(this, k);
        root.addView(back, new FrameLayout.LayoutParams(-1, -1));
        ScrollView s = new ScrollView(this);
        s.setFillViewport(true);
        s.setVerticalScrollBarEnabled(false);
        if (Build.VERSION.SDK_INT >= 26) s.setDefaultFocusHighlightEnabled(false);
        page = new LinearLayout(this);
        page.setOrientation(LinearLayout.VERTICAL);
        page.setPadding(k.dp(24), k.dp(20), k.dp(24), k.dp(16));
        // Nền tràn ra sau thanh trạng thái, còn nội dung chừa đúng phần bị che, kể cả bàn phím.
        root.setOnApplyWindowInsetsListener((v, i) -> {
            page.setPadding(k.dp(24) + i.getSystemWindowInsetLeft(), k.dp(20) + i.getSystemWindowInsetTop(), k.dp(24) + i.getSystemWindowInsetRight(), k.dp(16) + i.getSystemWindowInsetBottom());
            return i;
        });
        s.addView(page, new ViewGroup.LayoutParams(-1, -1));
        root.addView(s, new FrameLayout.LayoutParams(-1, -1));
        setContentView(root);
        if (token() == null) pairScreen(null);
        else load();
    }

    @Override
    protected void onResume() {
        super.onResume();
        front = true;
        listen();
        if (screen == WRITE && !busy.get()) idle();
    }

    @Override
    protected void onPause() {
        front = false;
        if (nfc != null) nfc.disableReaderMode(this);
        super.onPause();
    }

    @Override
    @SuppressWarnings("deprecation")
    public void onBackPressed() {
        if (busy.get()) return;
        if (screen == WRITE) pickScreen();
        else if (screen == PICK && !workshop.isEmpty()) writeScreen();
        else super.onBackPressed();
    }

    /** Giành quyền đọc thẻ khi app đang mở, để máy không tự bật trình duyệt lúc áp chip. */
    private void listen() {
        if (nfc == null || !nfc.isEnabled() || !front) return;
        Bundle o = new Bundle();
        o.putInt(NfcAdapter.EXTRA_READER_PRESENCE_CHECK_DELAY, 5000);
        nfc.enableReaderMode(this, this, NfcAdapter.FLAG_READER_NFC_A | NfcAdapter.FLAG_READER_SKIP_NDEF_CHECK, o);
    }

    private String token() {
        return store.getString("token", null);
    }

    private Api api() {
        return new Api(store.getString("site", site()), token());
    }

    String site() {
        return SITE;
    }

    boolean allowed(String url) {
        return url.startsWith("https://");
    }

    /** 0 dùng được, 1 đang tắt, 2 máy không có. */
    int nfcState() {
        return nfc == null ? 2 : nfc.isEnabled() ? 0 : 1;
    }

    // ---------- Khung ----------

    private void blank(int to) {
        screen = to;
        page.removeAllViews();
        ((ScrollView) page.getParent()).scrollTo(0, 0);
        boolean paper = to == PICK;
        back.paper(paper, -1, 0, false);
        bars(paper);
    }

    @SuppressWarnings("deprecation")
    private void bars(boolean paper) {
        int f = View.SYSTEM_UI_FLAG_LAYOUT_STABLE | View.SYSTEM_UI_FLAG_LAYOUT_FULLSCREEN | (paper ? View.SYSTEM_UI_FLAG_LIGHT_STATUS_BAR : 0);
        getWindow().setStatusBarColor(Color.TRANSPARENT);
        if (Build.VERSION.SDK_INT >= 27) {
            getWindow().setNavigationBarColor(Color.TRANSPARENT);
            f |= View.SYSTEM_UI_FLAG_LAYOUT_HIDE_NAVIGATION | (paper ? View.SYSTEM_UI_FLAG_LIGHT_NAVIGATION_BAR : 0);
        }
        if (Build.VERSION.SDK_INT >= 29) getWindow().setNavigationBarContrastEnforced(false);
        getWindow().getDecorView().setSystemUiVisibility(f);
    }

    private void logo(int top) {
        ImageView i = new ImageView(this);
        i.setImageResource(R.drawable.dau);
        LinearLayout.LayoutParams p = new LinearLayout.LayoutParams(k.dp(64), k.dp(64));
        p.topMargin = k.dp(top);
        page.addView(i, p);
    }

    // ---------- Ghép máy ----------

    private void pairScreen(String why) {
        blank(PAIR);
        logo(28);
        page.addView(k.text("Ghi chip CHẠM", 42, Color.WHITE, k.title), k.at(24, 0));
        page.addView(k.text(why != null ? why : "Trên trang quản trị, vào Chip NFC, bấm Lấy mã ghép máy rồi nhập mã vào đây.", 17, Look.MIST, k.body), k.at(8, 0));
        CodeField code = new CodeField(this, k);
        page.addView(code, k.at(26, 58));
        TextView err = k.text("", 16, 0xFFFFB9B0, k.bold);
        err.setAccessibilityLiveRegion(View.ACCESSIBILITY_LIVE_REGION_POLITE);
        err.setVisibility(View.GONE);
        page.addView(err, k.at(12, 0));
        EditText site = field(store.getString("site", site()), InputType.TYPE_CLASS_TEXT | InputType.TYPE_TEXT_VARIATION_URI);
        site.setContentDescription("Địa chỉ web CHẠM");
        site.setVisibility(View.GONE);
        TextView go = k.button("Ghép máy", Color.WHITE, Look.NAVY, 0);
        Runnable send = () -> {
            String c = code.getText().toString(), base = site.getText().toString().trim().replaceAll("/+$", "");
            String bad = c.length() != 8 ? "Nhập đủ 8 ký tự." : !allowed(base) ? "Địa chỉ web phải bắt đầu bằng https://" : null;
            err.setVisibility(bad == null ? View.GONE : View.VISIBLE);
            err.setText(bad);
            if (bad != null || !go.isEnabled()) return;
            go.setEnabled(false);
            go.setText("Đang ghép…");
            new Thread(() -> {
                try {
                    JSONObject r = new Api(base, null).call("pair", "code", c, "device", (Build.MANUFACTURER + " " + Build.MODEL).trim());
                    store.edit().putString("site", base).putString("token", r.optString("token")).apply();
                    ui(() -> {
                        ((InputMethodManager) getSystemService(INPUT_METHOD_SERVICE)).hideSoftInputFromWindow(page.getWindowToken(), 0);
                        load();
                    });
                } catch (ChipException e) {
                    ui(() -> {
                        err.setText(e.getMessage());
                        err.setVisibility(View.VISIBLE);
                        go.setEnabled(true);
                        go.setText("Ghép máy");
                    });
                }
            }).start();
        };
        go.setOnClickListener(v -> send.run());
        code.setOnEditorActionListener((v, a, e) -> {
            send.run();
            return true;
        });
        page.addView(go, k.at(20, 56));
        TextView other = k.link("Dùng địa chỉ web khác", Color.WHITE, null);
        other.setOnClickListener(v -> {
            other.setVisibility(View.GONE);
            site.setVisibility(View.VISIBLE);
        });
        page.addView(other, k.at(8, 0));
        page.addView(site, k.at(14, 54));
    }

    private EditText field(String value, int type) {
        EditText e = new EditText(this);
        e.setInputType(type);
        e.setSingleLine(true);
        e.setText(value);
        e.setTextSize(17);
        e.setTextColor(Look.INK);
        e.setHintTextColor(0xFF5F6885);
        e.setTypeface(k.body);
        e.setBackground(k.shape(Color.WHITE, 0xFFB4BFD8, 1, 12));
        e.setPadding(k.dp(16), 0, k.dp(16), 0);
        return e;
    }

    // ---------- Chọn xưởng ----------

    private void load() {
        blank(WAIT);
        logo(28);
        TextView t = k.text("Đang tải danh sách xưởng…", 17, Look.MIST, k.body);
        page.addView(t, k.at(22, 0));
        Api api = api();
        new Thread(() -> {
            try {
                JSONArray w = api.call("info").optJSONArray("workshops");
                ui(() -> {
                    ids.clear();
                    names.clear();
                    for (int i = 0; w != null && i < w.length(); i++) {
                        ids.add(w.optJSONObject(i).optString("id"));
                        names.add(w.optJSONObject(i).optString("name"));
                    }
                    workshop = store.getString("workshop", "");
                    if (ids.contains(workshop)) writeScreen();
                    else pickScreen();
                });
            } catch (Api.Expired e) {
                ui(() -> forget(e.getMessage()));
            } catch (ChipException e) {
                ui(() -> {
                    t.setText(e.getMessage());
                    TextView again = k.button("Thử lại", Color.WHITE, Look.NAVY, 0);
                    again.setOnClickListener(v -> load());
                    page.addView(again, k.at(20, 56));
                });
            }
        }).start();
    }

    private void pickScreen() {
        blank(PICK);
        if (!ids.contains(workshop)) workshop = "";
        page.addView(k.text("Ghi cho xưởng nào?", 34, Look.NAVY, k.title), k.at(16, 0));
        LinearLayout list = new LinearLayout(this);
        list.setOrientation(LinearLayout.VERTICAL);
        if (ids.size() > 7) {
            EditText find = field("", InputType.TYPE_CLASS_TEXT | InputType.TYPE_TEXT_FLAG_NO_SUGGESTIONS);
            find.setHint("Tìm tên xưởng");
            find.addTextChangedListener(new TextWatcher() {
                @Override
                public void beforeTextChanged(CharSequence s, int a, int b, int c) {}

                @Override
                public void onTextChanged(CharSequence s, int a, int b, int c) {}

                @Override
                public void afterTextChanged(Editable s) {
                    fill(list, s.toString());
                }
            });
            page.addView(find, k.at(18, 54));
        }
        page.addView(list, k.at(10, 0));
        fill(list, "");
    }

    private void fill(LinearLayout list, String q) {
        list.removeAllViews();
        String want = plain(q.trim());
        for (int i = 0; i < ids.size(); i++) {
            String id = ids.get(i);
            if (!plain(names.get(i)).contains(want)) continue;
            if (list.getChildCount() > 0) {
                View line = new View(this);
                line.setBackgroundColor(Look.LINE);
                list.addView(line, new LinearLayout.LayoutParams(-1, k.dp(1)));
            }
            TextView t = k.text(names.get(i), 18, Look.INK, id.equals(workshop) ? k.bold : k.body);
            t.setGravity(Gravity.CENTER_VERTICAL);
            t.setMinHeight(k.dp(60));
            t.setPadding(0, k.dp(8), 0, k.dp(8));
            t.setOnClickListener(v -> {
                workshop = id;
                store.edit().putString("workshop", id).apply();
                ((InputMethodManager) getSystemService(INPUT_METHOD_SERVICE)).hideSoftInputFromWindow(page.getWindowToken(), 0);
                writeScreen();
            });
            list.addView(t);
        }
        if (list.getChildCount() == 0) list.addView(k.text(ids.isEmpty() ? "Trên web chưa có xưởng nào." : "Không có xưởng nào tên như vậy.", 17, Look.SOFT, k.body), k.at(18, 0));
    }

    /** Bỏ dấu để gõ "gom" cũng ra "Gốm". */
    private static String plain(String s) {
        return Normalizer.normalize(s.toLowerCase(Locale.ROOT), Normalizer.Form.NFD).replaceAll("\\p{M}", "").replace('đ', 'd');
    }

    private String nameOf(String id) {
        int i = ids.indexOf(id);
        return i < 0 ? "" : names.get(i);
    }

    // ---------- Áp chip ----------

    private void writeScreen() {
        blank(WRITE);
        LinearLayout head = new LinearLayout(this);
        head.setGravity(Gravity.CENTER_VERTICAL);
        LinearLayout who = new LinearLayout(this);
        who.setOrientation(LinearLayout.VERTICAL);
        top = k.text("Ghi chip cho", 15, Look.MIST, k.body);
        name = k.text(nameOf(workshop), 22, Color.WHITE, k.title);
        who.addView(top);
        who.addView(name);
        head.addView(who, new LinearLayout.LayoutParams(0, -2, 1));
        change = k.link("Đổi", Color.WHITE, v -> {
            if (!busy.get()) pickScreen();
        });
        change.setContentDescription("Đổi xưởng");
        change.setGravity(Gravity.CENTER_VERTICAL | Gravity.END);
        change.setMinWidth(k.dp(72));
        head.addView(change);
        page.addView(head);

        dial = new Dial(this, k);
        LinearLayout.LayoutParams p = new LinearLayout.LayoutParams(-1, 0, 1);
        p.topMargin = p.bottomMargin = k.dp(18);
        dial.setMinimumHeight(k.dp(230));
        page.addView(dial, p);

        title = k.text("", 34, Color.WHITE, k.title);
        title.setAccessibilityLiveRegion(View.ACCESSIBILITY_LIVE_REGION_POLITE);
        page.addView(title);
        body = k.text("", 17, Look.MIST, k.body);
        body.setMinLines(3);
        page.addView(body, k.at(8, 0));
        help = k.button("Mở cài đặt NFC", Color.WHITE, Look.NAVY, 0);
        help.setOnClickListener(v -> startActivity(new Intent(Settings.ACTION_NFC_SETTINGS)));
        page.addView(help, k.at(14, 56));

        LinearLayout foot = new LinearLayout(this);
        foot.setGravity(Gravity.CENTER_VERTICAL);
        count = k.text("", 16, Look.MIST, k.body);
        foot.addView(count, new LinearLayout.LayoutParams(0, -2, 1));
        quit = k.link("Ngắt máy", Color.WHITE, v -> {
            if (!busy.get()) forget(null);
        });
        foot.addView(quit);
        page.addView(foot, k.at(12, 0));
        idle();
        listen();
    }

    private void say(boolean paper, String t, String b) {
        int hard = paper ? Look.NAVY : Color.WHITE, soft = paper ? Look.SOFT : Look.MIST;
        for (TextView v : new TextView[] {title, name, change, quit}) v.setTextColor(hard);
        for (TextView v : new TextView[] {body, top, count}) v.setTextColor(soft);
        if (!t.contentEquals(title.getText())) title.setText(t);
        body.setText(b);
        help.setVisibility(View.GONE);
        count.setText(done.isEmpty() ? "" : "Đã ghi " + done.size() + " chip");
        back.paper(paper, dial.getX() + dial.getWidth() / 2f, dial.getY() + dial.getHeight() / 2f, dial.getWidth() > 0);
        bars(paper);
    }

    private void idle() {
        int s = nfcState();
        if (s == 0) {
            say(false, "Áp chip vào lưng máy", "Giữ yên tới khi máy rung. Chưa thấy gì thì rê chip chậm quanh lưng máy.");
            dial.idle();
        } else {
            say(false, s == 1 ? "NFC đang tắt" : "Máy không có NFC", s == 1 ? "Bật NFC rồi quay lại đây là ghi được." : "Cần một điện thoại Android có NFC để ghi chip.");
            help.setVisibility(s == 1 ? View.VISIBLE : View.GONE);
            dial.off();
        }
    }

    /** Quên phiên trên máy này, và báo máy chủ xóa luôn. */
    private void forget(String why) {
        Api old = api();
        store.edit().remove("token").remove("workshop").apply();
        done.clear();
        workshop = "";
        pairScreen(why);
        if (why == null) new Thread(() -> {
            try {
                old.call("bye");
            } catch (ChipException e) {
                // Mất mạng thì phiên cũng tự hết sau một ngày
            }
        }).start();
    }

    @Override
    public void onTagDiscovered(Tag tag) {
        IsoDep iso = IsoDep.get(tag);
        write(new Ntag424.Link() {
            private boolean open;

            @Override
            public byte[] send(byte[] a) throws IOException {
                if (!open) {
                    iso.connect();
                    iso.setTimeout(3000);
                    open = true;
                }
                return iso.transceive(a);
            }
        }, iso == null ? null : tag.getId());
        try {
            if (iso != null) iso.close();
        } catch (IOException | SecurityException e) {
            // chip đã rời máy
        }
    }

    /** Chạy trên luồng riêng. id rỗng nghĩa là thẻ không nói được chuẩn của NTAG 424. */
    void write(Ntag424.Link link, byte[] id) {
        String w = workshop;
        if (screen != WRITE || w.isEmpty() || !busy.compareAndSet(false, true)) return;
        try {
            if (id == null) throw new ChipException("Đây là tag thường, không có khóa nên không chống giả được. Dùng chip NTAG 424 DNA.");
            String uid = new ChipWriter(link, api().forWorkshop(w), (n, t) -> ui(() -> {
                say(false, STEPS[n - 1], "Giữ yên, đừng nhấc chip ra.");
                dial.work(n);
            })).run(id);
            ui(() -> {
                done.add(uid);
                say(true, "Xong, nhấc chip ra", "Chip này đã thuộc về " + nameOf(w) + ". Áp chip tiếp theo để ghi tiếp.");
                dial.done(nameOf(w), uid, new SimpleDateFormat("dd.MM.yyyy", Locale.ROOT).format(new Date()));
            });
            buzz(0, 220);
        } catch (Api.Expired e) {
            ui(() -> forget(e.getMessage()));
            buzz(0, 80, 90, 80);
        } catch (ChipException e) {
            failed("Chưa ghi được", e.getMessage());
        } catch (IOException | SecurityException e) {
            failed("Chip rời máy sớm quá", "Chip không hỏng đâu. Áp lại và giữ yên lâu hơn, app làm tiếp phần còn lại.");
        } catch (RuntimeException e) {
            failed("App gặp lỗi", "Chụp màn hình này gửi nhóm CHẠM: " + e);
        } finally {
            busy.set(false);
        }
    }

    private void failed(String t, String b) {
        ui(() -> {
            say(false, t, b);
            dial.fail();
        });
        buzz(0, 80, 90, 80);
    }

    @SuppressWarnings("deprecation")
    private void buzz(long... p) {
        Vibrator v = (Vibrator) getSystemService(VIBRATOR_SERVICE);
        if (v == null) return;
        if (Build.VERSION.SDK_INT >= 26) v.vibrate(VibrationEffect.createWaveform(p, -1));
        else v.vibrate(p, -1);
    }

    private void ui(Runnable r) {
        runOnUiThread(() -> {
            if (!isFinishing()) r.run();
        });
    }
}
