package vn.cham.ghichip;

import android.content.Context;
import android.content.res.ColorStateList;
import android.graphics.Color;
import android.graphics.Typeface;
import android.graphics.drawable.GradientDrawable;
import android.graphics.drawable.RippleDrawable;
import android.view.Gravity;
import android.view.View;
import android.widget.LinearLayout;
import android.widget.TextView;

/** Màu, chữ và vài khối dựng sẵn, lấy đúng của web CHẠM. */
final class Look {
    static final int NAVY = 0xFF1A275E, INK = 0xFF131A36, SOFT = 0xFF414B6B, LINE = 0xFFDBE1EE, WASH = 0xFFE6EBF5, RED = 0xFFC9372C, BAD = 0xFFA32A21, CORAL = 0xFFF08A7E;
    /** Chữ phụ trên nền chàm. */
    static final int MIST = 0xFFC9D3EC;

    final Context c;
    final Typeface body, bold, title;

    Look(Context c) {
        this.c = c;
        body = Typeface.createFromAsset(c.getAssets(), "chu.ttf");
        bold = Typeface.createFromAsset(c.getAssets(), "chu-dam.ttf");
        title = Typeface.createFromAsset(c.getAssets(), "tieu-de.ttf");
    }

    int dp(float v) {
        return Math.round(v * c.getResources().getDisplayMetrics().density);
    }

    TextView text(String s, float sp, int color, Typeface f) {
        TextView t = new TextView(c);
        t.setText(s);
        t.setTextSize(sp);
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
