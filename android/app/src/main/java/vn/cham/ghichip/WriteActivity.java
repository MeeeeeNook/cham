package vn.cham.ghichip;

import android.app.Activity;
import android.content.Context;
import android.content.Intent;
import android.content.SharedPreferences;
import android.graphics.Color;
import android.nfc.NfcAdapter;
import android.nfc.Tag;
import android.nfc.tech.IsoDep;
import android.os.Build;
import android.os.Bundle;
import android.os.SystemClock;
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

/**
 * Ghi chip NTAG 424 DNA. Mở từ trang đã đăng nhập thì nhận sẵn mã, mở riêng thì gõ mã ghép.
 * Người của xưởng: mỗi chip gắn vào món kế tiếp. Quản trị: chip trắng cấp cho xưởng đã chọn.
 */
public class WriteActivity extends Activity implements NfcAdapter.ReaderCallback {
    static final String SITE = "https://cham-beta-steel.vercel.app";
    private static final String[] STEPS = {"Đang đọc số chip", "Đang lấy khóa", "Đang ghi đường dẫn", "Đang nạp khóa riêng", "Đang kiểm tra chữ ký", "Đang khóa chip"};
    private static final int PAIR = 0, PICK = 1, WRITE = 2, WAIT = 3;

    private static final class Piece {
        final String code;
        final int serial;

        Piece(String code, int serial) {
            this.code = code;
            this.serial = serial;
        }
    }

    /** Một dòng để chọn: xưởng (không có danh sách món) hoặc sản phẩm. */
    private static final class Group {
        final String id, name;
        final List<Piece> todo = new ArrayList<>();

        Group(String id, String name) {
            this.id = id;
            this.name = name;
        }
    }

    private SharedPreferences store;
    private NfcAdapter nfc;
    private Look k;
    private Backdrop back;
    private LinearLayout page;
    private int screen = WAIT;
    /** Mở từ trong app, đã đăng nhập: khóa phiên chỉ giữ trong bộ nhớ. */
    private boolean inApp;
    private String token, site;
    private boolean shop;
    private final Set<String> done = new HashSet<>();
    private final List<Group> groups = new ArrayList<>();
    private final AtomicBoolean busy = new AtomicBoolean();
    private volatile Group now;
    private volatile boolean front;
    private String lastUid = "";
    private long lastAt;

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
        s.addView(page, new ViewGroup.LayoutParams(-1, -1));
        root.addView(s, new FrameLayout.LayoutParams(-1, -1));
        Look.insets(root, (l, t, r, d) -> page.setPadding(k.dp(24) + l, k.dp(20) + t, k.dp(24) + r, k.dp(16) + d));
        setContentView(root);
        String code = getIntent().getStringExtra("code");
        inApp = code != null;
        site = inApp ? getIntent().getStringExtra("site") : store.getString("site", home());
        token = inApp ? null : store.getString("token", null);
        if (inApp) {
            blank(WAIT);
            logo(28);
            TextView t = k.text("Đang mở phần ghi chip…", 17, Look.MIST, k.body);
            page.addView(t, k.at(22, 0));
            pair(site, code, this::load, m -> {
                t.setText(m);
                TextView out = k.button("Quay lại", Color.WHITE, Look.NAVY, 0);
                out.setOnClickListener(v -> finish());
                page.addView(out, k.at(20, 56));
            });
        } else if (token == null) pairScreen(null);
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
    protected void onDestroy() {
        // Phiên mở từ trong app chỉ dùng cho lần này.
        if (inApp && token != null && isFinishing()) bye(api());
        super.onDestroy();
    }

    @Override
    @SuppressWarnings("deprecation")
    public void onBackPressed() {
        if (busy.get()) return;
        if (screen == WRITE && groups.size() > 1 && !fixed()) pickScreen();
        else super.onBackPressed();
    }

    /** Trang web đã chỉ rõ sản phẩm hoặc món, nên không cho đổi trong này. */
    private boolean fixed() {
        return extra("product") != null || extra("passport") != null;
    }

    private String extra(String n) {
        String v = getIntent().getStringExtra(n);
        return v == null || v.isEmpty() ? null : v;
    }

    /** Giành quyền đọc thẻ khi app đang mở, để máy không tự bật trình duyệt lúc áp chip. */
    private void listen() {
        if (nfc == null || !nfc.isEnabled() || !front) return;
        Bundle o = new Bundle();
        o.putInt(NfcAdapter.EXTRA_READER_PRESENCE_CHECK_DELAY, 5000);
        nfc.enableReaderMode(this, this, NfcAdapter.FLAG_READER_NFC_A | NfcAdapter.FLAG_READER_SKIP_NDEF_CHECK, o);
    }

    private Api api() {
        return new Api(site, token);
    }

    String home() {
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
        back.paper(to == PICK, -1, 0, false);
        Look.bars(this, to == PICK);
    }

    private void logo(int top) {
        ImageView i = new ImageView(this);
        i.setImageResource(R.drawable.dau);
        LinearLayout.LayoutParams p = new LinearLayout.LayoutParams(k.dp(64), k.dp(64));
        p.topMargin = k.dp(top);
        page.addView(i, p);
    }

    private void hideKeys() {
        ((InputMethodManager) getSystemService(Context.INPUT_METHOD_SERVICE)).hideSoftInputFromWindow(page.getWindowToken(), 0);
    }

    // ---------- Ghép máy ----------

    private interface Say {
        void with(String m);
    }

    private void pair(String base, String code, Runnable ok, Say bad) {
        new Thread(() -> {
            try {
                JSONObject r = new Api(base, null).call("pair", "code", code, "device", (Build.MANUFACTURER + " " + Build.MODEL).trim());
                ui(() -> {
                    token = r.optString("token");
                    site = base;
                    if (!inApp) store.edit().putString("site", base).putString("token", token).apply();
                    ok.run();
                });
            } catch (ChipException e) {
                ui(() -> bad.with(e.getMessage()));
            }
        }).start();
    }

    private void pairScreen(String why) {
        blank(PAIR);
        logo(28);
        page.addView(k.text("Ghi chip bằng mã", 40, Color.WHITE, k.title), k.at(24, 0));
        page.addView(k.text(why != null ? why : "Trên web CHẠM, mở Ghi chip NFC, bấm Lấy mã rồi nhập vào đây.", 17, Look.MIST, k.body), k.at(8, 0));
        CodeField code = new CodeField(this, k);
        page.addView(code, k.at(26, 58));
        TextView err = k.text("", 16, 0xFFFFB9B0, k.bold);
        err.setAccessibilityLiveRegion(View.ACCESSIBILITY_LIVE_REGION_POLITE);
        err.setVisibility(View.GONE);
        page.addView(err, k.at(12, 0));
        EditText web = field(store.getString("site", home()), InputType.TYPE_CLASS_TEXT | InputType.TYPE_TEXT_VARIATION_URI);
        web.setContentDescription("Địa chỉ web CHẠM");
        web.setVisibility(View.GONE);
        TextView go = k.button("Bắt đầu", Color.WHITE, Look.NAVY, 0);
        Runnable send = () -> {
            String c = code.getText().toString(), base = web.getText().toString().trim().replaceAll("/+$", "");
            String bad = c.length() != 8 ? "Nhập đủ 8 ký tự." : !allowed(base) ? "Địa chỉ web phải bắt đầu bằng https://" : null;
            err.setVisibility(bad == null ? View.GONE : View.VISIBLE);
            err.setText(bad);
            if (bad != null || !go.isEnabled()) return;
            go.setEnabled(false);
            go.setText("Đang mở…");
            pair(base, c, () -> {
                hideKeys();
                load();
            }, m -> {
                err.setText(m);
                err.setVisibility(View.VISIBLE);
                go.setEnabled(true);
                go.setText("Bắt đầu");
            });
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
            web.setVisibility(View.VISIBLE);
        });
        page.addView(other, k.at(8, 0));
        page.addView(web, k.at(14, 54));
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

    // ---------- Chọn xưởng, chọn sản phẩm ----------

    private void load() {
        blank(WAIT);
        logo(28);
        TextView t = k.text("Đang tải danh sách…", 17, Look.MIST, k.body);
        page.addView(t, k.at(22, 0));
        Api api = api();
        new Thread(() -> {
            try {
                JSONObject r = api.call("info");
                ui(() -> read(r));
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

    private void read(JSONObject r) {
        groups.clear();
        shop = r.has("products");
        JSONArray a = r.optJSONArray(shop ? "products" : "workshops");
        String product = extra("product"), one = extra("passport");
        for (int i = 0; a != null && i < a.length(); i++) {
            JSONObject o = a.optJSONObject(i);
            Group g = new Group(o.optString("id"), o.optString("name"));
            JSONArray items = o.optJSONArray("items");
            for (int j = 0; items != null && j < items.length(); j++) {
                Piece p = new Piece(items.optJSONObject(j).optString("code"), items.optJSONObject(j).optInt("serial"));
                if (one == null || one.equals(p.code)) g.todo.add(p);
            }
            if (shop && (g.todo.isEmpty() || product != null && !product.equals(g.id))) continue;
            groups.add(g);
        }
        now = null;
        if (shop && fixed()) {
            if (groups.isEmpty()) endScreen("Món này có chip rồi", "Không còn món nào cần ghi ở đây.");
            else {
                now = groups.get(0);
                writeScreen();
            }
            return;
        }
        String last = store.getString("workshop", "");
        for (Group g : groups) if (!shop && g.id.equals(last)) now = g;
        if (now != null) writeScreen();
        else pickScreen();
    }

    private void endScreen(String t, String b) {
        blank(WAIT);
        logo(28);
        page.addView(k.text(t, 36, Color.WHITE, k.title), k.at(24, 0));
        page.addView(k.text(b, 17, Look.MIST, k.body), k.at(8, 0));
        TextView out = k.button(inApp ? "Quay lại" : "Đóng", Color.WHITE, Look.NAVY, 0);
        out.setOnClickListener(v -> finish());
        page.addView(out, k.at(22, 56));
    }

    private void pickScreen() {
        blank(PICK);
        page.addView(k.text(shop ? "Ghi chip cho món nào?" : "Ghi cho xưởng nào?", 34, Look.NAVY, k.title), k.at(16, 0));
        LinearLayout list = new LinearLayout(this);
        list.setOrientation(LinearLayout.VERTICAL);
        if (groups.size() > 7) {
            EditText find = field("", InputType.TYPE_CLASS_TEXT | InputType.TYPE_TEXT_FLAG_NO_SUGGESTIONS);
            find.setHint(shop ? "Tìm tên sản phẩm" : "Tìm tên xưởng");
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
        for (Group g : groups) {
            if (!plain(g.name).contains(want) || shop && g.todo.isEmpty()) continue;
            if (list.getChildCount() > 0) {
                View line = new View(this);
                line.setBackgroundColor(Look.LINE);
                list.addView(line, new LinearLayout.LayoutParams(-1, k.dp(1)));
            }
            LinearLayout row = new LinearLayout(this);
            row.setGravity(Gravity.CENTER_VERTICAL);
            row.setMinimumHeight(k.dp(60));
            row.setPadding(0, k.dp(8), 0, k.dp(8));
            row.addView(k.text(g.name, 18, Look.INK, g == now ? k.bold : k.body), new LinearLayout.LayoutParams(0, -2, 1));
            if (shop) {
                TextView n = k.text(String.valueOf(g.todo.size()), 24, Look.NAVY, k.title);
                n.setContentDescription(g.todo.size() + " món chưa có chip");
                n.setPadding(k.dp(16), 0, 0, 0);
                row.addView(n);
            }
            row.setOnClickListener(v -> {
                now = g;
                if (!shop) store.edit().putString("workshop", g.id).apply();
                hideKeys();
                writeScreen();
            });
            list.addView(row);
        }
        if (list.getChildCount() == 0) list.addView(k.text(!want.isEmpty() ? "Không có tên nào như vậy." : shop ? "Món nào trong kho cũng có chip rồi." : "Trên web chưa có xưởng nào.", 17, Look.SOFT, k.body), k.at(18, 0));
    }

    /** Bỏ dấu để gõ "gom" cũng ra "Gốm". */
    private static String plain(String s) {
        return Normalizer.normalize(s.toLowerCase(Locale.ROOT), Normalizer.Form.NFD).replaceAll("\\p{M}", "").replace('đ', 'd');
    }

    // ---------- Áp chip ----------

    private void writeScreen() {
        blank(WRITE);
        LinearLayout head = new LinearLayout(this);
        head.setGravity(Gravity.CENTER_VERTICAL);
        LinearLayout who = new LinearLayout(this);
        who.setOrientation(LinearLayout.VERTICAL);
        top = k.text("Ghi chip cho", 15, Look.MIST, k.body);
        name = k.text("", 22, Color.WHITE, k.title);
        who.addView(top);
        who.addView(name);
        head.addView(who, new LinearLayout.LayoutParams(0, -2, 1));
        change = k.link("Đổi", Color.WHITE, v -> {
            if (!busy.get()) pickScreen();
        });
        change.setContentDescription(shop ? "Đổi sản phẩm" : "Đổi xưởng");
        change.setGravity(Gravity.CENTER_VERTICAL | Gravity.END);
        change.setMinWidth(k.dp(72));
        change.setVisibility(fixed() && shop ? View.GONE : View.VISIBLE);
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
        quit = k.link(inApp ? "Quay lại" : "Ngắt máy", Color.WHITE, v -> {
            if (busy.get()) return;
            if (inApp) finish();
            else forget(null);
        });
        foot.addView(quit);
        page.addView(foot, k.at(12, 0));
        idle();
        listen();
    }

    private Piece next() {
        return shop && !now.todo.isEmpty() ? now.todo.get(0) : null;
    }

    private String label(Piece p) {
        return p == null ? now.name : now.name + ", số " + p.serial;
    }

    private void say(boolean paper, String t, String b, String who) {
        int hard = paper ? Look.NAVY : Color.WHITE, soft = paper ? Look.SOFT : Look.MIST;
        for (TextView v : new TextView[] {title, name, change, quit}) v.setTextColor(hard);
        for (TextView v : new TextView[] {body, top, count}) v.setTextColor(soft);
        if (!t.contentEquals(title.getText())) title.setText(t);
        body.setText(b);
        name.setText(who);
        help.setVisibility(View.GONE);
        count.setText(shop ? (now.todo.isEmpty() ? "Hết món cần ghi" : "Còn " + now.todo.size() + " món") : done.isEmpty() ? "" : "Đã ghi " + done.size() + " chip");
        back.paper(paper, dial.getX() + dial.getWidth() / 2f, dial.getY() + dial.getHeight() / 2f, dial.getWidth() > 0);
        Look.bars(this, paper);
    }

    private void idle() {
        int s = nfcState();
        if (shop && now.todo.isEmpty()) return;
        String who = label(next());
        if (s == 0) {
            say(false, "Áp chip vào lưng máy", "Giữ yên tới khi máy rung. Chưa thấy gì thì rê chip chậm quanh lưng máy.", who);
            dial.idle();
        } else {
            say(false, s == 1 ? "NFC đang tắt" : "Máy không có NFC", s == 1 ? "Bật NFC rồi quay lại đây là ghi được." : "Cần một điện thoại Android có NFC để ghi chip.", who);
            help.setVisibility(s == 1 ? View.VISIBLE : View.GONE);
            dial.off();
        }
    }

    private static void bye(Api old) {
        new Thread(() -> {
            try {
                old.call("bye");
            } catch (ChipException e) {
                // Mất mạng thì phiên cũng tự hết sau một ngày
            }
        }).start();
    }

    /** Quên phiên trên máy này, và báo máy chủ xóa luôn. */
    private void forget(String why) {
        if (inApp) {
            token = null;
            endScreen("Phiên ghi chip đã hết", why == null ? "Quay lại rồi mở lại phần ghi chip." : "Quay lại rồi bấm Ghi chip lần nữa.");
            return;
        }
        Api old = api();
        store.edit().remove("token").remove("workshop").apply();
        token = null;
        done.clear();
        now = null;
        pairScreen(why);
        if (why == null) bye(old);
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
        Group g = now;
        if (screen != WRITE || g == null || shop && g.todo.isEmpty() || !busy.compareAndSet(false, true)) return;
        Piece p = next();
        String who = label(p);
        try {
            if (id == null) throw new ChipException("Đây là tag thường, không có khóa nên không chống giả được. Dùng chip NTAG 424 DNA.");
            // Chip vừa ghi xong còn nằm sát máy, máy đọc lại lần nữa: bỏ qua, đừng tính cho món kế tiếp.
            String same = vn.cham.ghichip.core.Crypto.hex(id);
            if (shop && same.equals(lastUid) && SystemClock.elapsedRealtime() - lastAt < 8000) return;
            String uid = new ChipWriter(link, api().target(shop ? "passport" : "workshop", shop ? p.code : g.id), (n, t) -> ui(() -> {
                say(false, STEPS[n - 1], "Giữ yên, đừng nhấc chip ra.", who);
                dial.work(n);
            })).run(id);
            lastUid = uid;
            lastAt = SystemClock.elapsedRealtime();
            ui(() -> {
                done.add(uid);
                if (shop) g.todo.remove(p);
                Piece q = next();
                say(true, "Xong, nhấc chip ra", !shop ? "Chip này đã thuộc về " + g.name + ". Áp chip tiếp theo để ghi tiếp." : "Dán chip này lên món số " + p.serial + ". " + (q == null ? "Hết món cần ghi rồi." : "Áp chip tiếp theo cho món số " + q.serial + "."), who);
                dial.done(g.name, uid, shop ? "SỐ " + p.serial : "ĐÃ GHI", new SimpleDateFormat("dd.MM.yyyy", Locale.ROOT).format(new Date()));
            });
            buzz(0, 220);
        } catch (Api.Expired e) {
            ui(() -> forget(e.getMessage()));
            buzz(0, 80, 90, 80);
        } catch (ChipException e) {
            failed("Chưa ghi được", e.getMessage(), who);
        } catch (IOException | SecurityException e) {
            failed("Chip rời máy sớm quá", "Chip không hỏng đâu. Áp lại và giữ yên lâu hơn, app làm tiếp phần còn lại.", who);
        } catch (RuntimeException e) {
            failed("App gặp lỗi", "Chụp màn hình này gửi nhóm CHẠM: " + e, who);
        } finally {
            busy.set(false);
        }
    }

    private void failed(String t, String b, String who) {
        ui(() -> {
            say(false, t, b, who);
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
