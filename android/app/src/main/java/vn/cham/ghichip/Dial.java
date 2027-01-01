package vn.cham.ghichip;

import android.animation.ValueAnimator;
import android.content.Context;
import android.graphics.Canvas;
import android.graphics.Color;
import android.graphics.Paint;
import android.graphics.Path;
import android.graphics.RectF;
import android.view.View;
import android.view.animation.LinearInterpolator;
import android.view.animation.OvershootInterpolator;

/** Hình giữa màn: con chip có dấu CHẠM, vòng ngoài sáu nấc ứng với sáu bước. Xong thì đổi thành con dấu đỏ. */
final class Dial extends View {
    private static final int IDLE = 0, WORK = 1, FAIL = 2, DONE = 3, OFF = 4, HOLD = 5;
    private final Paint p = new Paint(Paint.ANTI_ALIAS_FLAG);
    private final Path path = new Path();
    private final RectF r = new RectF();
    private final Look k;
    private int mode = OFF, step;
    private float t;
    private String name = "", uid = "", big = "", day = "";
    private ValueAnimator run;

    Dial(Context c, Look k) {
        super(c);
        this.k = k;
        setImportantForAccessibility(IMPORTANT_FOR_ACCESSIBILITY_NO);
    }

    void off() {
        set(OFF, 0, null);
    }

    /** Đang giữ một thẻ, chờ người dùng bấm ghi. */
    void hold() {
        parts = 1;
        set(HOLD, 0, null);
    }

    void idle() {
        if (mode == IDLE) return;
        parts = 5;
        ValueAnimator a = ValueAnimator.ofFloat(0, 1).setDuration(2600);
        a.setRepeatCount(ValueAnimator.INFINITE);
        a.setInterpolator(new LinearInterpolator());
        set(IDLE, 0, a);
    }

    private int parts = 6;

    void work(int n, int of) {
        parts = of;
        set(WORK, n, ValueAnimator.ofFloat(0, .92f).setDuration(1200));
    }

    /** Dừng ở đúng nấc đang làm. */
    void fail() {
        set(FAIL, mode == WORK ? step : 0, null);
    }

    void done(String name, String uid, String big, String day) {
        this.name = name.toUpperCase(new java.util.Locale("vi"));
        this.uid = uid;
        this.big = big;
        this.day = day;
        ValueAnimator a = ValueAnimator.ofFloat(0, 1).setDuration(380);
        a.setInterpolator(new OvershootInterpolator(1.4f));
        a.setStartDelay(140);
        set(DONE, 6, a);
    }

    private void set(int m, int n, ValueAnimator a) {
        if (run != null) run.cancel();
        mode = m;
        step = n;
        t = 0;
        run = a;
        if (a != null) {
            a.addUpdateListener(v -> {
                t = (float) v.getAnimatedValue();
                invalidate();
            });
            a.start();
        }
        invalidate();
    }

    @Override
    protected void onDetachedFromWindow() {
        if (run != null) run.cancel();
        super.onDetachedFromWindow();
    }

    /** Màn hình tắt hoặc app ở phía sau thì thôi vẽ, đỡ tốn pin. */
    @Override
    protected void onWindowVisibilityChanged(int v) {
        super.onWindowVisibilityChanged(v);
        if (run == null) return;
        if (v == VISIBLE) run.resume();
        else run.pause();
    }

    @Override
    protected void onMeasure(int w, int h) {
        int want = k.dp(100), width = MeasureSpec.getSize(w);
        setMeasuredDimension(width, MeasureSpec.getMode(h) == MeasureSpec.EXACTLY ? MeasureSpec.getSize(h) : want);
    }

    @Override
    protected void onDraw(Canvas c) {
        float s = Math.min(Math.min(getWidth(), getHeight()) - k.dp(8), k.dp(330));
        c.translate(getWidth() / 2f, getHeight() / 2f);
        if (mode == DONE) stamp(c, s);
        else chip(c, s);
    }

    private void pen(int color, float width) {
        p.setColor(color);
        p.setStyle(width > 0 ? Paint.Style.STROKE : Paint.Style.FILL);
        p.setStrokeWidth(width);
        p.setStrokeCap(Paint.Cap.BUTT);
    }

    private void chip(Canvas c, float s) {
        float ring = s * .475f, disc = s * .33f, w = s * .026f;
        r.set(-ring, -ring, ring, ring);
        for (int i = 0; i < parts; i++) {
            float each = 360f / parts, from = -90 + i * each + 3.5f, all = each - 7;
            pen(mode == HOLD ? Color.WHITE : 0x33FFFFFF, w);
            c.drawArc(r, from, all, false, p);
            float part = mode == WORK ? (i + 1 < step ? 1 : i + 1 == step ? t : 0) : mode == FAIL && i + 1 < step ? 1 : 0;
            pen(Color.WHITE, w);
            if (part > 0) c.drawArc(r, from, all * part, false, p);
            if (mode == FAIL && i + 1 == step) {
                pen(Look.CORAL, w);
                c.drawArc(r, from, all, false, p);
            }
        }
        if (mode == IDLE) for (int i = 0; i < 2; i++) {
            float q = (t + i * .5f) % 1;
            pen(Color.argb(Math.round(95 * (1 - q)), 255, 255, 255), s * .007f);
            c.drawCircle(0, 0, disc + (ring - disc - w) * q, p);
        }
        c.save();
        if (mode == FAIL) c.rotate(-9);
        pen(mode == OFF ? 0xFFB9C4E0 : Color.WHITE, 0);
        c.drawCircle(0, 0, disc, p);
        // cuộn dây ăng ten
        pen(0xFF8EA3D6, s * .0055f);
        for (int i = 0; i < 5; i++) c.drawCircle(0, 0, disc * (.93f - i * .055f), p);
        seal(c, disc * .84f);
        c.restore();
    }

    private void seal(Canvas c, float a) {
        float h = a / 2;
        pen(Look.RED, 0);
        r.set(-h, -h, h, h);
        c.drawRoundRect(r, a * .14f, a * .14f, p);
        pen(Color.WHITE, a * .032f);
        h = a * .41f;
        r.set(-h, -h, h, h);
        c.drawRoundRect(r, a * .075f, a * .075f, p);
        pen(Color.WHITE, 0);
        p.setTypeface(k.title);
        p.setTextAlign(Paint.Align.CENTER);
        p.setTextSize(a * .335f);
        c.drawText("CH", 0, -a * .035f, p);
        c.drawText("ẠM", 0, a * .285f, p);
    }

    private void stamp(Canvas c, float s) {
        if (t <= 0) return;
        float z = 1.35f - .35f * t;
        c.scale(z, z);
        c.rotate(-7);
        int red = Color.argb(Math.round(255 * Math.min(1, t * 1.6f)), 0xC9, 0x37, 0x2C);
        float out = s * .47f, in = s * .315f, mid = (out + in) / 2;
        pen(red, s * .02f);
        c.drawCircle(0, 0, out, p);
        pen(red, s * .007f);
        c.drawCircle(0, 0, in, p);
        pen(red, 0);
        p.setTextAlign(Paint.Align.CENTER);
        p.setTypeface(k.bold);
        r.set(-mid, -mid, mid, mid);
        arc(c, name, s * .068f, mid, 180, 180, .36f);
        arc(c, uid, s * .056f, mid, 180, -180, .36f);
        p.setTypeface(k.title);
        p.setTextSize(s * (big.length() > 6 ? .13f : .16f));
        c.drawText(big, 0, s * .035f, p);
        p.setTypeface(k.bold);
        p.setTextSize(s * .052f);
        c.drawText(day, 0, s * .125f, p);
    }

    private void arc(Canvas c, String s, float size, float radius, float from, float sweep, float drop) {
        p.setTextSize(size);
        float max = radius * (float) Math.PI * .86f, len = p.measureText(s);
        if (len > max) p.setTextSize(size = size * max / len);
        path.reset();
        path.addArc(r, from, sweep);
        c.drawTextOnPath(s, path, 0, size * drop, p);
    }
}
