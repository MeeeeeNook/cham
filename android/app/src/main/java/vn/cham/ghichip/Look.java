package vn.cham.ghichip;

import android.app.Activity;
import android.content.Context;
import android.content.res.ColorStateList;
import android.graphics.Color;
import android.graphics.Typeface;
import android.graphics.drawable.GradientDrawable;
import android.graphics.drawable.RippleDrawable;
import android.graphics.Insets;
import android.os.Build;
import android.util.TypedValue;
import android.view.Gravity;
import android.view.View;
import android.view.WindowInsets;
import android.view.WindowManager;
import android.widget.LinearLayout;
import android.widget.TextView;

/** Màu, chữ và vài khối dựng sẵn, lấy đúng của web CHẠM. */
final class Look {
    static final int NAVY = 0xFF1A275E, INK = 0xFF131A36, SOFT = 0xFF414B6B, LINE = 0xFFDBE1EE, WASH = 0xFFE6EBF5, RED = 0xFFC9372C, BAD = 0xFFA32A21, CORAL = 0xFFF08A7E;
    /** Chữ phụ trên nền chàm. */
    static final int MIST = 0xFFC9D3EC;

    final Context c;
    final Typeface body, bold, title;
    /** Chữ to theo cài đặt của máy, nhưng dừng ở mức bố cục còn chứa được. */
    private final float big;
    private static Typeface[] kept;

    Look(Context c) {
        this.c = c;
        if (kept == null) kept = new Typeface[] {Typeface.createFromAsset(c.getAssets(), "chu.ttf"), Typeface.createFromAsset(c.getAssets(), "chu-dam.ttf"), Typeface.createFromAsset(c.getAssets(), "tieu-de.ttf")};
        body = kept[0];
        bold = kept[1];
        title = kept[2];
        big = scale(c, 1.2f);
    }

    static float scale(Context c, float max) {
        return Math.min(c.getResources().getConfiguration().fontScale, max);
    }

    interface Pad {
        void set(int left, int top, int right, int bottom);
    }

    /** Nền tràn ra sau thanh trạng thái, còn nội dung chừa đúng phần bị che, kể cả bàn phím. */
    @SuppressWarnings("deprecation")
    static void insets(View root, Pad p) {
        root.setOnApplyWindowInsetsListener((v, i) -> {
            // Đã chừa chỗ ở đây rồi thì báo cho lớp trong là không còn gì che. Không báo thì WebView đời mới chừa thêm lần nữa: hở một dải trên đầu và dưới bàn phím.
            if (Build.VERSION.SDK_INT >= 30) {
                int all = WindowInsets.Type.systemBars() | WindowInsets.Type.displayCutout() | WindowInsets.Type.ime();
                Insets s = i.getInsets(all);
                p.set(s.left, s.top, s.right, s.bottom);
                return new WindowInsets.Builder(i).setInsets(all, Insets.NONE).setDisplayCutout(null).build();
            }
            p.set(i.getSystemWindowInsetLeft(), i.getSystemWindowInsetTop(), i.getSystemWindowInsetRight(), i.getSystemWindowInsetBottom());
            WindowInsets r = i.consumeSystemWindowInsets();
            return Build.VERSION.SDK_INT >= 28 ? r.consumeDisplayCutout() : r;
        });
    }

    @SuppressWarnings("deprecation")
    static void bars(Activity a, boolean paper) {
        bars(a, paper, paper);
    }

    /** paper, foot: phía trên và phía dưới màn hình đang là nền trắng, nên biểu tượng của máy phải màu tối. */
    @SuppressWarnings("deprecation")
    static void bars(Activity a, boolean paper, boolean foot) {
        int f = View.SYSTEM_UI_FLAG_LAYOUT_STABLE | View.SYSTEM_UI_FLAG_LAYOUT_FULLSCREEN | (paper ? View.SYSTEM_UI_FLAG_LIGHT_STATUS_BAR : 0);
        a.getWindow().setStatusBarColor(Color.TRANSPARENT);
        if (Build.VERSION.SDK_INT >= 28 && a.getWindow().getAttributes().layoutInDisplayCutoutMode != WindowManager.LayoutParams.LAYOUT_IN_DISPLAY_CUTOUT_MODE_SHORT_EDGES) {
            WindowManager.LayoutParams w = a.getWindow().getAttributes();
            w.layoutInDisplayCutoutMode = WindowManager.LayoutParams.LAYOUT_IN_DISPLAY_CUTOUT_MODE_SHORT_EDGES;
            a.getWindow().setAttributes(w);
        }
        if (Build.VERSION.SDK_INT >= 27) {
            a.getWindow().setNavigationBarColor(Color.TRANSPARENT);
            f |= View.SYSTEM_UI_FLAG_LAYOUT_HIDE_NAVIGATION | (foot ? View.SYSTEM_UI_FLAG_LIGHT_NAVIGATION_BAR : 0);
        }
        if (Build.VERSION.SDK_INT >= 29) a.getWindow().setNavigationBarContrastEnforced(false);
        a.getWindow().getDecorView().setSystemUiVisibility(f);
    }

    int dp(float v) {
        return Math.round(v * c.getResources().getDisplayMetrics().density);
    }

    TextView text(String s, float sp, int color, Typeface f) {
        TextView t = new TextView(c);
        t.setText(s);
        t.setTextSize(TypedValue.COMPLEX_UNIT_DIP, sp * big);
        t.setTextColor(color);
        t.setTypeface(f);
        t.setLineSpacing(0, f == title ? 1.02f : 1.16f);
        return t;
    }

    GradientDrawable shape(int fill, int line, int width, float r) {
        GradientDrawable g = new GradientDrawable();
        g.setColor(fill);
        g.setCornerRadius(dp(r));
        if (width > 0) g.setStroke(dp(width), line);
        return g;
    }

    /** Nút: nền đặc hoặc chỉ viền. */
    TextView button(String s, int fill, int color, int line) {
        TextView t = text(s, 17, color, bold);
        t.setGravity(Gravity.CENTER);
        t.setBackground(new RippleDrawable(ColorStateList.valueOf(fill == Color.WHITE || fill == 0 ? 0x221A275E : 0x33FFFFFF), shape(fill, line, line == 0 ? 0 : 1, 12), shape(Color.WHITE, 0, 0, 12)));
        t.setClickable(true);
        t.setFocusable(true);
        return t;
    }

    /** Chữ bấm được, vùng chạm cao ít nhất 48dp. */
    TextView link(String s, int color, View.OnClickListener l) {
        TextView t = text(s, 16, color, bold);
        t.setGravity(Gravity.CENTER_VERTICAL);
        t.setMinHeight(dp(48));
        t.setOnClickListener(l);
        return t;
    }

    LinearLayout.LayoutParams at(int top, int height) {
        LinearLayout.LayoutParams p = new LinearLayout.LayoutParams(-1, height > 0 ? dp(height) : -2);
        p.topMargin = dp(top);
        return p;
    }
}
